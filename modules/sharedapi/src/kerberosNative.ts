import { existsSync } from "node:fs"
import { join } from "node:path"
import type { KerberosAuthConfig } from "./index"

const SUPPORTED_TARGETS = new Set([
  "darwin-arm64",
  "darwin-x64",
  "freebsd-arm64",
  "freebsd-x64",
  "linux-arm64",
  "linux-s390x",
  "linux-x64",
  "win32-x64"
])
const GSS_MECH_OID_SPNEGO = 6
const SAFE_ERROR_CODES = new Set([
  "ENOENT",
  "EACCES",
  "EPERM",
  "ENOEXEC",
  "ENOTSUP",
  "ERR_DLOPEN_FAILED",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ABORT_ERR",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "CERT_HAS_EXPIRED",
  "SEC_E_NO_CREDENTIALS",
  "SEC_E_TARGET_UNKNOWN",
  "SEC_E_WRONG_PRINCIPAL",
  "SEC_E_TIME_SKEW",
  "SEC_E_LOGON_DENIED",
  "SEC_E_INVALID_TOKEN",
  "KRB5KDC_ERR_S_PRINCIPAL_UNKNOWN",
  "KRB5KRB_AP_ERR_SKEW",
  "GSS_S_FAILURE",
  "GSS_S_NO_CRED"
])

export type KerberosTrace = (message: string) => void

export function kerberosFailureDetails(error: unknown): string {
  const category =
    error instanceof SyntaxError
      ? "syntax"
      : error instanceof TypeError
        ? "type"
        : error instanceof Error
          ? "error"
          : "unknown"
  let current = error
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const details = current as { code?: unknown; message?: unknown; cause?: unknown }
    if (typeof details.code === "string" && SAFE_ERROR_CODES.has(details.code))
      return `category=${category} code=${details.code}`
    if (typeof details.message === "string") {
      const code =
        details.message.match(/\b0x[0-9a-f]{8}\b/i)?.[0] ||
        [...SAFE_ERROR_CODES].find(
          value =>
            details.message &&
            typeof details.message === "string" &&
            details.message.includes(value)
        )
      if (code) return `category=${category} code=${code}`
    }
    current = details.cause
  }
  return `category=${category} code=redacted`
}

type NativeCallback<Value> = (error: Error | null, value: Value) => void

interface NativeClient {
  readonly contextComplete: boolean
  step(challenge: string, callback: NativeCallback<string>): void
}

interface NativeBindings {
  initializeClient(
    service: string,
    options: { mechOID: number },
    callback: NativeCallback<NativeClient>
  ): void
}

export interface KerberosContext {
  readonly complete: boolean
  step(challenge: string): Promise<string>
}

const bindings = new Map<string, NativeBindings>()

export function kerberosService(
  config: KerberosAuthConfig | undefined,
  baseUrl: string,
  platform: string = process.platform
): string {
  const explicitSpn = config?.spn?.trim()
  const hostname = config?.sapHostname?.trim() || new URL(baseUrl).hostname
  const realm = config?.realm?.trim().toUpperCase()
  if (platform === "win32") return explicitSpn || `HTTP/${hostname}${realm ? `@${realm}` : ""}`
  if (realm || (explicitSpn?.includes("/") && explicitSpn.includes("@")))
    throw new Error(
      "Configure the SAP service realm in the OS Kerberos configuration on this platform. " +
        "Use HTTP@hostname for an explicit SPN."
    )
  return explicitSpn?.replace(/^([^/@]+)\/([^/@]+)$/, "$1@$2") || `HTTP@${hostname}`
}

export function kerberosBinaryPath(
  vendorRoot: string,
  platform: string = process.platform,
  architecture: string = process.arch
): string {
  const target = `${platform}-${architecture}`
  if (!SUPPORTED_TARGETS.has(target))
    throw new Error(`Kerberos SSO has no bundled native binary for ${target}.`)
  if (platform === "linux") {
    const report = process.report?.getReport() as
      { header?: { glibcVersionRuntime?: string } } | undefined
    if (!report?.header?.glibcVersionRuntime)
      throw new Error("Kerberos SSO requires glibc on Linux; musl/Alpine is not supported.")
  }
  return join(vendorRoot, target, "kerberos.node")
}

function loadBindings(vendorRoot: string, trace: KerberosTrace): NativeBindings {
  trace(
    `native.runtime platform=${process.platform} arch=${process.arch} node=${process.versions.node} electron=${process.versions.electron || "none"} napi=${process.versions.napi || "none"} requiredNapi=9`
  )
  let binaryPath: string
  try {
    binaryPath = kerberosBinaryPath(vendorRoot)
  } catch (error) {
    trace(`native.target.rejected ${kerberosFailureDetails(error)}`)
    throw error
  }
  const cached = bindings.get(binaryPath)
  trace(`native.target.selected target=${process.platform}-${process.arch} cached=${!!cached}`)
  if (cached) return cached
  if (Number(process.versions.napi || 0) < 9) {
    trace("native.load.rejected reason=node-api-too-old")
    throw new Error("Kerberos SSO requires a VS Code runtime supporting Node-API 9 or later.")
  }
  if (!existsSync(binaryPath)) {
    trace("native.load.rejected reason=binary-missing")
    throw new Error("The bundled Kerberos SSO binary is missing. Reinstall the extension.")
  }
  const nativeModule = { exports: {} as NativeBindings }
  const started = Date.now()
  trace("native.load.start")
  try {
    process.dlopen(nativeModule, binaryPath)
  } catch (error) {
    trace(`native.load.failed elapsedMs=${Date.now() - started} ${kerberosFailureDetails(error)}`)
    throw new Error(
      "Cannot load Kerberos SSO. Check that the OS Kerberos/GSSAPI libraries are installed."
    )
  }
  trace(`native.load.success elapsedMs=${Date.now() - started}`)
  bindings.set(binaryPath, nativeModule.exports)
  return nativeModule.exports
}

export async function createNativeKerberosContext(
  vendorRoot: string,
  service: string,
  trace: KerberosTrace = () => {}
): Promise<KerberosContext> {
  const native = loadBindings(vendorRoot, trace)
  const started = Date.now()
  trace("native.context.start mechanism=spnego credentials=os-default")
  const client = await new Promise<NativeClient>((resolve, reject) => {
    native.initializeClient(service, { mechOID: GSS_MECH_OID_SPNEGO }, (error, value) => {
      if (error) reject(error)
      else resolve(value)
    })
  }).catch(error => {
    trace(
      `native.context.failed elapsedMs=${Date.now() - started} ${kerberosFailureDetails(error)}`
    )
    throw new Error(`Kerberos context initialization failed (${kerberosFailureDetails(error)}).`)
  })
  trace(
    `native.context.success elapsedMs=${Date.now() - started} complete=${client.contextComplete}`
  )
  return {
    get complete() {
      return client.contextComplete
    },
    step: challenge =>
      new Promise<string>((resolve, reject) => {
        const started = Date.now()
        trace(`native.step.start challengePresent=${!!challenge}`)
        client.step(challenge, (error, token) => {
          if (error) {
            trace(
              `native.step.failed elapsedMs=${Date.now() - started} ${kerberosFailureDetails(error)}`
            )
            reject(
              new Error(`Kerberos token generation failed (${kerberosFailureDetails(error)}).`)
            )
          } else {
            trace(
              `native.step.success elapsedMs=${Date.now() - started} tokenPresent=${!!token} complete=${client.contextComplete}`
            )
            resolve(token)
          }
        })
      }).catch(error => {
        trace(`native.step.rejected ${kerberosFailureDetails(error)}`)
        throw new Error(`Kerberos token generation failed (${kerberosFailureDetails(error)}).`)
      })
  }
}
