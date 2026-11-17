/**
 * Kerberos / SPNEGO Authentication
 *
 * Uses the OS-native credential stack to authenticate to SAP systems
 * with Kerberos/SPNEGO (e.g. SAP Secure Login Client on Windows).
 *
 * Vendored kerberos native bindings answer HTTP Negotiate challenges with
 * request-local SSPI/GSSAPI contexts. Windows also retains the PowerShell
 * cookie bootstrap and SAP Secure Login Client certificate fallback.
 *
 * Flow:
 *  1. Windows domain user has a Kerberos TGT (domain login or SAP Secure Login Client)
 *  2. PowerShell makes an HTTP request to SAP with UseDefaultCredentials=true
 *  3. .NET/SSPI handles the full SPNEGO Negotiate handshake transparently
 *  4. We capture the session cookies (MYSAPSSO2, SAP_SESSIONID_*) from the response
 *  5. Subsequent ADT requests use those cookies through an external cookie session
 *     (no Basic Authorization header is sent). When SAP rejects them, the
 *     handshake is repeated silently to obtain fresh cookies.
 *
 * Prerequisites:
 *  - Windows domain-joined machine with valid Kerberos TGT
 *  - SAP ICF service configured for SPNego authentication
 */

import { execFile } from "child_process"
import { type CookieSessionClient, type CookieSessionOptions } from "abap-adt-api"
import {
  createKerberosSessionOptions,
  createNativeKerberosContext,
  kerberosBinaryPath,
  kerberosService,
  kerberosFailureDetails
} from "vscode-abap-remote-fs-sharedapi"
import { fileURLToPath } from "node:url"
import { type AuthResult, type KerberosAuthConfig } from "./types"
import { PasswordVault, log } from "../lib"
import { formatKey } from "../config"
import { buildCookieHeaders, sanitizeCookie, toStringArray } from "./utils"

const VAULT_SERVICE = "vscode.abapfs.kerberos"
const kerberosVendorRoot = fileURLToPath(new URL("./vendor/kerberos", import.meta.url))
const traceKerberos = (message: string) => log.trace(`[kerberos][client] ${message}`)
let lastBootstrapId = 0
let lastSessionId = 0

/** SAP session cookie name patterns that indicate successful authentication. */
const SAP_AUTH_COOKIE_PATTERNS = [
  /^MYSAPSSO2$/i,
  /^SAP_SESSIONID_/i,
  /^sap-XCSRF/i,
  /^SAP_CLIENTID/i
]

function isAuthCookie(name: string): boolean {
  return SAP_AUTH_COOKIE_PATTERNS.some(p => p.test(name))
}

/** Store captured session cookies securely. */
export async function storeKerberosCookies(connId: string, cookies: string[]): Promise<void> {
  const vault = PasswordVault.get()
  traceKerberos(`cookies.store.start count=${cookies.length}`)
  try {
    await vault.setPassword(VAULT_SERVICE, formatKey(connId), JSON.stringify(cookies))
  } catch (error) {
    traceKerberos(`cookies.store.failed ${kerberosFailureDetails(error)}`)
    throw new Error(`Kerberos cookie storage failed (${kerberosFailureDetails(error)}).`)
  }
  traceKerberos(`cookies.stored count=${cookies.length}`)
}

/** Retrieve stored session cookies. */
export async function getKerberosCookies(connId: string): Promise<string[]> {
  const vault = PasswordVault.get()
  traceKerberos("cookies.read.start")
  let raw: string | undefined | null
  try {
    raw = await vault.getPassword(VAULT_SERVICE, formatKey(connId))
  } catch (error) {
    traceKerberos(`cookies.read.failed ${kerberosFailureDetails(error)}`)
    throw new Error(`Kerberos cookie retrieval failed (${kerberosFailureDetails(error)}).`)
  }
  if (!raw) {
    traceKerberos("cookies.cache empty=true")
    return []
  }
  try {
    const parsed = JSON.parse(raw)
    const result = toStringArray(parsed)
    traceKerberos(`cookies.cache count=${result.length}`)
    return result
  } catch (e) {
    traceKerberos(`cookies.cache.invalid ${kerberosFailureDetails(e)}`)
    return []
  }
}

/** Clear stored session cookies. */
export async function clearKerberosCookies(connId: string): Promise<void> {
  const vault = PasswordVault.get()
  traceKerberos("cookies.clear.start")
  try {
    await vault.deletePassword(VAULT_SERVICE, formatKey(connId))
  } catch (error) {
    traceKerberos(`cookies.clear.failed ${kerberosFailureDetails(error)}`)
    throw new Error(`Kerberos cookie removal failed (${kerberosFailureDetails(error)}).`)
  }
  traceKerberos("cookies.cleared")
}

/**
 * Build the PowerShell script that performs Windows SSO authentication.
 *
 * Strategy (two-phase fallback):
 *  Phase 1: Try UseDefaultCredentials (NTLM/Kerberos/SPNEGO)
 *           Works for domain-joined machines with a valid Kerberos TGT.
 *  Phase 2: If Phase 1 returns 401, scan the Windows certificate store
 *           (CurrentUser\My) for client authentication certificates and
 *           retry with client certificate auth.
 *           Works for SAP Secure Login Client (SLC) which installs X.509
 *           certificates into the Windows cert store.
 *
 * Output: JSON with { method, status, cookies, authHeader, error? }
 */
function buildNegotiateScript(skipSsl: boolean): string {
  const lines: string[] = []
  lines.push(
    `param([string]$TargetUrl)`,
    `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8`,
    ``,
    `function DoRequest($uri, $useDefaultCreds, $cert) {`,
    `  if ($TargetSpn) {`,
    `    [System.Net.AuthenticationManager]::CustomTargetNameDictionary[$uri.AbsoluteUri] = $TargetSpn`,
    `    [System.Net.AuthenticationManager]::CustomTargetNameDictionary[$uri.GetLeftPart([System.UriPartial]::Authority)] = $TargetSpn`,
    `  }`,
    `  $req = [System.Net.HttpWebRequest]::Create($uri)`,
    `  $req.Method = 'GET'`,
    // ADT rejects requests without Accept (400 SADT_RESOURCE 034 "Accept header missing")
    `  $req.Accept = '*/*'`,
    `  $req.AllowAutoRedirect = $false`,
    `  $req.CookieContainer = New-Object System.Net.CookieContainer`
  )
  if (skipSsl) {
    lines.push(
      `  [System.Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }`
    )
  }
  lines.push(
    `  if ($useDefaultCreds) {`,
    `    $req.UseDefaultCredentials = $true`,
    `    $req.PreAuthenticate = $true`,
    `  }`,
    `  if ($cert) {`,
    `    $req.ClientCertificates.Add($cert) | Out-Null`,
    `  }`,
    `  $resp = $null`,
    `  try { $resp = $req.GetResponse() } catch [System.Net.WebException] {`,
    `    if ($_.Exception.Response) { $resp = $_.Exception.Response }`,
    `    else { throw }`,
    `  }`,
    `  $status = [int]$resp.StatusCode`,
    `  $cookies = @()`,
    `  foreach ($c in $resp.Cookies) {`,
    `    $cookies += "$($c.Name)=$($c.Value)"`,
    `  }`,
    `  $setCookieHeader = $resp.Headers['Set-Cookie']`,
    `  if ($setCookieHeader) {`,
    `    foreach ($part in $setCookieHeader -split ',(?=[^ ])') {`,
    `      $kv = ($part.Trim() -split ';')[0].Trim()`,
    `      if ($kv -match '=') {`,
    `        $name = ($kv -split '=')[0]`,
    `        $found = $false`,
    `        foreach ($existing in $cookies) { if ($existing.StartsWith("$name=")) { $found = $true } }`,
    `        if (-not $found) { $cookies += $kv }`,
    `      }`,
    `    }`,
    `  }`,
    `  $authHeader = $resp.Headers['WWW-Authenticate']`,
    `  $resp.Close()`,
    `  return @{ status = $status; cookies = $cookies; authHeader = $authHeader }`,
    `}`,
    ``,
    `try {`,
    `  $uri = [System.Uri]::new($TargetUrl)`,
    ``,
    `  # ── Phase 1: Kerberos/NTLM via UseDefaultCredentials ──`,
    `  $r1 = DoRequest $uri $true $null`,
    `  if ($r1.status -ge 200 -and $r1.status -lt 400) {`,
    `    @{ method = 'kerberos'; status = $r1.status; cookies = $r1.cookies; authHeader = $r1.authHeader } | ConvertTo-Json -Compress`,
    `    exit`,
    `  }`,
    ``,
    `  # Phase 1 failed — log it`,
    `  $phase1Status = $r1.status`,
    `  $phase1Auth = $r1.authHeader`,
    ``,
    `  # ── Phase 2: Client certificate from Windows cert store (SLC) ──`,
    `  $certs = Get-ChildItem Cert:\\CurrentUser\\My | Where-Object {`,
    `    $_.HasPrivateKey -and`,
    `    $_.NotAfter -gt (Get-Date) -and`,
    `    ($_.EnhancedKeyUsageList.Count -eq 0 -or ($_.EnhancedKeyUsageList | Where-Object { $_.ObjectId -eq '1.3.6.1.5.5.7.3.2' }))`,
    `  } | Sort-Object NotAfter -Descending`,
    ``,
    `  $certCount = @($certs).Count`,
    `  $triedCerts = 0`,
    ``,
    `  foreach ($cert in $certs) {`,
    `    $triedCerts++`,
    `    try {`,
    `      $r2 = DoRequest $uri $false $cert`,
    `      if ($r2.status -ge 200 -and $r2.status -lt 400) {`,
    `        @{ method = 'certificate'; status = $r2.status; cookies = $r2.cookies; authHeader = $r2.authHeader } | ConvertTo-Json -Compress`,
    `        exit`,
    `      }`,
    `    } catch {`,
    `      # This cert didn't work, try next`,
    `    }`,
    `  }`,
    ``,
    `  # Both phases failed`,
    `  @{`,
    `    error = "All SSO methods failed"`,
    `    phase1Status = $phase1Status`,
    `    phase1Auth = $phase1Auth`,
    `    certsFound = $certCount`,
    `    certsTried = $triedCerts`,
    `  } | ConvertTo-Json -Compress`,
    `} catch {`,
    `  @{ error = $_.Exception.Message } | ConvertTo-Json -Compress`,
    `}`
  )
  return lines.join("\n")
}

interface NegotiateResult {
  method: "kerberos" | "certificate"
  status: number
  cookies: string[]
  authHeader?: string
}

interface NegotiateFailureResult {
  error: string
  phase1Status?: number
  phase1Auth?: string
  certsFound?: number
  certsTried?: number
}

type PowerShellNegotiateResult = NegotiateResult | NegotiateFailureResult

function normalizeKerberosSpn(value: string): string {
  return value.trim()
}

function buildKerberosSpn(
  kerberosConfig: KerberosAuthConfig | undefined,
  sapBaseUrl: string
): string | undefined {
  const explicitSpn = kerberosConfig?.spn?.trim()
  if (explicitSpn) {
    return normalizeKerberosSpn(explicitSpn)
  }

  const sapHostname = kerberosConfig?.sapHostname?.trim()
  const realm = kerberosConfig?.realm?.trim().toUpperCase()
  if (!sapHostname && !realm) {
    return undefined
  }

  const baseHost = sapHostname || new URL(sapBaseUrl).hostname
  return `HTTP/${baseHost}${realm ? `@${realm}` : ""}`
}

function isNegotiateFailureResult(
  result: PowerShellNegotiateResult
): result is NegotiateFailureResult {
  return "error" in result
}

/**
 * Execute Windows SSO via PowerShell and return session cookies.
 * Timeout: 30 seconds.
 *
 * SECURITY: The URL is embedded as a PowerShell single-quoted string literal.
 * Single-quoted strings in PowerShell are verbatim — no variable expansion
 * or escaping occurs. The only char that needs escaping is ' (doubled as '').
 */
function runPowerShellNegotiate(
  url: string,
  skipSsl: boolean,
  targetSpn?: string
): Promise<NegotiateResult> {
  return new Promise((resolve, reject) => {
    const bootstrapId = ++lastBootstrapId
    const started = Date.now()
    const trace = (message: string) => traceKerberos(`bootstrap=${bootstrapId} ${message}`)
    const safeUrl = url.replace(/'/g, "''")
    const safeTargetSpn = targetSpn ? targetSpn.replace(/'/g, "''") : undefined
    const script = buildNegotiateScript(skipSsl)
    const finalScript = script.replace(
      "param([string]$TargetUrl)",
      [
        `$TargetUrl = '${safeUrl}'`,
        `$TargetSpn = ${safeTargetSpn ? `'${safeTargetSpn}'` : "$null"}`
      ].join("\n")
    )
    trace(
      `powershell.start timeoutMs=30000 skipTlsValidation=${skipSsl} spnOverride=${!!targetSpn}`
    )
    const child = execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", finalScript],
      { timeout: 30_000, windowsHide: true },
      (error, stdout, stderr) => {
        if (error) {
          trace(
            `powershell.process.failed elapsedMs=${Date.now() - started} killed=${!!error.killed} stderrPresent=${!!stderr} ${kerberosFailureDetails(error)}`
          )
          reject(
            new Error(
              `Windows SSO helper failed (${kerberosFailureDetails(error)}). Enable ABAP FS trace logging for diagnostic stages.`
            )
          )
          return
        }
        trace(
          `powershell.process.finished elapsedMs=${Date.now() - started} stdoutPresent=${!!stdout.trim()} stderrPresent=${!!stderr}`
        )
        try {
          const result = JSON.parse(stdout.trim()) as PowerShellNegotiateResult
          if (isNegotiateFailureResult(result) && result.error !== "All SSO methods failed") {
            const details = kerberosFailureDetails(new Error(result.error))
            trace(`powershell.script.failed ${details}`)
            reject(new Error(`Windows SSO helper reported an error (${details}).`))
            return
          }
          if (isNegotiateFailureResult(result) && result.error === "All SSO methods failed") {
            // Structured failure — build a descriptive error
            const status = typeof result.phase1Status === "number" ? result.phase1Status : 0
            const found = typeof result.certsFound === "number" ? result.certsFound : 0
            const tried = typeof result.certsTried === "number" ? result.certsTried : 0
            const negotiateOffered = /(?:^|,)\s*Negotiate(?:\s|,|$)/i.test(result.phase1Auth || "")
            const p1 = `Phase 1 (Kerberos/NTLM): HTTP ${status}, Negotiate offered: ${negotiateOffered}`
            const p2 = `Phase 2 (Certificate): found ${found}, tried ${tried}`
            trace(
              `powershell.authentication.failed status=${status} negotiateOffered=${negotiateOffered} certificatesFound=${found} certificatesTried=${tried}`
            )
            reject(
              new Error(
                `Windows SSO authentication failed.\n` +
                  `  ${p1}\n` +
                  `  ${p2}\n` +
                  `\n` +
                  `Possible causes:\n` +
                  `  • No valid Kerberos TGT (for SPNEGO)\n` +
                  `  • SAP Secure Login Client not running or not logged in (for certificate SSO)\n` +
                  `  • Certificate not mapped to a SAP user (check CERTRULE/STRUST in SAP)\n` +
                  `  • SPNego or certificate auth not enabled on the SAP ICF service`
              )
            )
            return
          }
          if (isNegotiateFailureResult(result)) {
            trace("powershell.authentication.failed reason=unexpected-result")
            reject(new Error("Windows SSO returned an unexpected failure result."))
            return
          }
          trace(
            `powershell.authentication.success method=${result.method === "certificate" ? "certificate" : "kerberos"} status=${typeof result.status === "number" ? result.status : 0} cookieCount=${Array.isArray(result.cookies) ? result.cookies.length : 0}`
          )
          resolve({
            method: result.method || "unknown",
            status: result.status || 0,
            cookies: result.cookies || [],
            authHeader: result.authHeader || undefined
          })
        } catch (e) {
          trace(`powershell.result.invalid ${kerberosFailureDetails(e)}`)
          reject(
            new Error("Failed to parse the Windows SSO helper result; its output was redacted.")
          )
        }
      }
    )
    child.stdin?.end()
  })
}

/** SAP tracking cookies sent even on auth failure — must be excluded. */
const SAP_TRACKING_COOKIES = [/^sap-usercontext$/i, /^sap-contextid$/i]

function isTrackingCookie(name: string): boolean {
  return SAP_TRACKING_COOKIES.some(p => p.test(name))
}

/**
 * Perform Windows SSO authentication against SAP and capture session cookies.
 * Tries Kerberos/NTLM first, then falls back to Windows cert store (SLC).
 */
async function negotiateWithSap(
  kerberosConfig: KerberosAuthConfig | undefined,
  sapBaseUrl: string,
  sapClient: string,
  skipSsl: boolean
): Promise<string[]> {
  if (process.platform !== "win32") {
    throw new Error(
      "Kerberos/SPNEGO authentication is currently supported on Windows only. " +
        "Your machine must be domain-joined with a valid Kerberos TGT, or have SAP Secure Login Client running."
    )
  }

  if (!/^https?:\/\//i.test(sapBaseUrl)) {
    throw new Error("Windows SSO requires an HTTP(S) URL")
  }

  const url = `${sapBaseUrl}/sap/bc/adt/discovery?sap-client=${encodeURIComponent(sapClient)}`
  const targetSpn = buildKerberosSpn(kerberosConfig, sapBaseUrl)
  traceKerberos(`bootstrap.start transport=powershell spnOverride=${!!targetSpn}`)
  const result = await runPowerShellNegotiate(url, skipSsl, targetSpn)

  // Filter out SAP tracking cookies (sap-usercontext etc.) — these are sent on ALL
  // responses including 401 failures and do NOT indicate successful authentication.
  const allCookies = result.cookies.map(cookie => sanitizeCookie(cookie))
  const sessionCookies = allCookies.filter(c => !isTrackingCookie(c.split("=")[0]))

  traceKerberos(`bootstrap.cookies received=${allCookies.length} usable=${sessionCookies.length}`)

  if (sessionCookies.length === 0) {
    // runPowerShellNegotiate already throws on auth failure, but guard just in case
    traceKerberos("bootstrap.failed reason=no-session-cookies")
    throw new Error(`SSO handshake returned HTTP ${result.status} but no usable session cookies.`)
  }

  if (result.method === "certificate") {
    traceKerberos("bootstrap.success method=certificate")
  } else {
    traceKerberos("bootstrap.success method=kerberos")
  }

  return sessionCookies
}

/**
 * Build an AuthResult for Kerberos/SPNEGO/SLC authentication.
 *
 * Performs the SSO handshake, captures cookies, stores them securely,
 * and returns an AuthResult that injects those cookies on every request.
 */
export async function buildKerberosAuth(
  connId: string,
  kerberosConfig: KerberosAuthConfig | undefined,
  sapBaseUrl: string,
  sapClient: string,
  skipSsl: boolean
): Promise<AuthResult> {
  traceKerberos(
    `auth.start platform=${process.platform} arch=${process.arch} spnOverride=${!!kerberosConfig?.spn?.trim()} hostOverride=${!!kerberosConfig?.sapHostname?.trim()} realmOverride=${!!kerberosConfig?.realm?.trim()} skipTlsValidation=${skipSsl}`
  )
  kerberosBinaryPath(kerberosVendorRoot)
  if (process.platform !== "win32") {
    await createNativeKerberosContext(
      kerberosVendorRoot,
      kerberosService(kerberosConfig, sapBaseUrl),
      traceKerberos
    )
    traceKerberos("auth.native-ready basicAuth=false")
    return { passwordOrFetcher: "kerberos-sso" }
  }
  const cookies = await negotiateWithSap(kerberosConfig, sapBaseUrl, sapClient, skipSsl)
  await storeKerberosCookies(connId, cookies)

  const headers = buildCookieHeaders(cookies)

  traceKerberos(`auth.ready cookieCount=${cookies.length} basicAuth=false`)
  return {
    passwordOrFetcher: "kerberos-sso",
    ...(headers ? { headers } : {})
  }
}

/**
 * Re-authenticate (clear cached cookies and redo SSO handshake).
 */
export async function refreshKerberosAuth(
  connId: string,
  kerberosConfig: KerberosAuthConfig | undefined,
  sapBaseUrl: string,
  sapClient: string,
  skipSsl: boolean
): Promise<AuthResult> {
  traceKerberos("auth.refresh.start")
  if (process.platform !== "win32")
    return buildKerberosAuth(connId, kerberosConfig, sapBaseUrl, sapClient, skipSsl)
  await clearKerberosCookies(connId)
  const cookies = await negotiateWithSap(kerberosConfig, sapBaseUrl, sapClient, skipSsl)
  await storeKerberosCookies(connId, cookies)

  const headers = buildCookieHeaders(cookies)

  traceKerberos(`auth.refresh.finished cookieCount=${cookies.length}`)
  return {
    passwordOrFetcher: "kerberos-sso",
    ...(headers ? { headers } : {})
  }
}

/**
 * Build ADTClient options for a Kerberos/SPNEGO cookie session.
 *
 * The client authenticates only with the captured SAP cookies, so the placeholder
 * password passed to the ADTClient constructor is never sent as Basic authentication
 * (which would count as a failed logon and could lock the SAP user).
 * When SAP rejects the cookies, a new SSPI handshake is run to acquire fresh ones;
 * it is non-interactive, so it is safe to run on expiry.
 */
export function createKerberosClientOptions(
  connId: string,
  kerberosConfig: KerberosAuthConfig | undefined,
  sapBaseUrl: string,
  sapClient: string,
  skipSsl: boolean,
  callbacks: {
    onStatefulFailure?: (client: CookieSessionClient) => void | Promise<void>
    signal?: CookieSessionOptions["signal"]
  } = {}
) {
  const sessionId = ++lastSessionId
  const trace = (message: string) => traceKerberos(`session=${sessionId} ${message}`)
  trace("session.create transport=adt-session")
  return createKerberosSessionOptions(
    {
      id: `kerberos:${formatKey(connId)}`,
      loadCookies: async () => {
        const cookies = await getKerberosCookies(connId)
        return buildCookieHeaders(cookies)?.Cookie
      },
      acquireCookies: async ({ reason }) => {
        if (process.platform !== "win32") {
          trace("cookies.acquire.skipped reason=native-platform")
          return undefined
        }
        trace(`cookies.acquire.start reason=${reason}`)
        const cookies = await negotiateWithSap(kerberosConfig, sapBaseUrl, sapClient, skipSsl)
        await storeKerberosCookies(connId, cookies)
        return buildCookieHeaders(cookies)?.Cookie
      },
      signal: callbacks.signal,
      onCookiesChanged: async cookieHeader => {
        const cookies = cookieHeader
          .split(";")
          .map(cookie => cookie.trim())
          .filter(Boolean)
        trace(`cookies.changed count=${cookies.length}`)
        if (cookies.length) await storeKerberosCookies(connId, cookies)
      },
      onStatefulSessionLost: ({ client }) => callbacks.onStatefulFailure?.(client)
    },
    sapBaseUrl,
    () =>
      createNativeKerberosContext(
        kerberosVendorRoot,
        kerberosService(kerberosConfig, sapBaseUrl),
        trace
      ),
    trace
  )
}
