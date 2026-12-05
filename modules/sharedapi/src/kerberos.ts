import {
  createCookieSessionOptions,
  withRequest,
  type AdtExtension,
  type AdtResponse,
  type CookieSessionOptions
} from "abap-adt-api"
import { CookieJar } from "abap-adt-api/build/AdtSession.js"
import { isHttpClientException } from "abap-adt-api/build/AdtHTTP.js"
import type { KerberosClient } from "kerberos"
import type { KerberosAuthConfig } from "./index"

export type KerberosContext = Pick<KerberosClient, "contextComplete" | "step">
export type KerberosTrace = (message: string) => void

const SUPPORTED_TARGETS = new Set([
  "darwin-arm64",
  "darwin-x64",
  "linux-arm64",
  "linux-s390x",
  "linux-x64",
  "win32-x64"
])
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

export function assertKerberosPlatformSupported(
  platform: string = process.platform,
  architecture: string = process.arch
) {
  const target = `${platform}-${architecture}`
  if (!SUPPORTED_TARGETS.has(target))
    throw new Error(`Kerberos SSO has no upstream prebuild for ${target}.`)
  if (platform === "linux") {
    const report = process.report?.getReport() as
      { header?: { glibcVersionRuntime?: string } } | undefined
    if (!report?.header?.glibcVersionRuntime)
      throw new Error("Kerberos SSO requires glibc on Linux; musl/Alpine is not supported.")
  }
}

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

let lastRequestId = 0

function negotiateChallenge(headers: AdtResponse["headers"]): string | undefined {
  const value = Object.entries(headers).find(
    ([name]) => name.toLowerCase() === "www-authenticate"
  )?.[1]
  const values = Array.isArray(value) ? value : [String(value ?? "")]
  for (const header of values) {
    const match = /(?:^|,)\s*Negotiate(?:\s+([A-Za-z0-9+/]+={0,2}))?\s*(?=,|$)/i.exec(header)
    if (match) return match[1] || ""
  }
  return undefined
}

export function createNegotiateExtension(
  baseUrl: string,
  createContext: () => Promise<KerberosContext>,
  trace: KerberosTrace = () => {}
): AdtExtension {
  const origin = new URL(baseUrl).origin
  return {
    id: "kerberos:negotiate",
    async handle(context, next) {
      const requestId = ++lastRequestId
      const emit = (message: string) => trace(`request=${requestId} ${message}`)
      const started = Date.now()
      const method = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"].includes(
        context.request.method.toUpperCase()
      )
        ? context.request.method.toUpperCase()
        : "other"
      emit(
        `request.start method=${method} login=${context.isLogin} stateful=${context.isStateful} attempt=${context.attempt}`
      )
      if (new URL(context.request.url, baseUrl).origin !== origin) {
        emit("request.rejected reason=cross-origin")
        throw new Error("Kerberos credentials may only be sent to the configured SAP origin.")
      }
      let request = context.request
      let security: KerberosContext | undefined
      for (let round = 0; ; round++) {
        let response: AdtResponse
        emit(`request.send round=${round} negotiateAuthorization=${!!security}`)
        try {
          response = await next(request)
        } catch (error) {
          if (!isHttpClientException(error) || !error.response) {
            emit(
              `request.transport-failed round=${round} elapsedMs=${Date.now() - started} ${kerberosFailureDetails(error)}`
            )
            throw error
          }
          if (error.response.status !== 401) {
            emit(
              `request.http-failed round=${round} status=${error.response.status} elapsedMs=${Date.now() - started}`
            )
            throw error
          }
          response = error.response
        }
        const challenge = negotiateChallenge(response.headers)
        emit(
          `request.response round=${round} status=${response.status} negotiateOffered=${challenge !== undefined} serverTokenPresent=${!!challenge} setCookieCount=${response.headers["set-cookie"]?.length || 0} csrfPresent=${Object.keys(response.headers).some(name => name.toLowerCase() === "x-csrf-token")}`
        )
        if (response.status !== 401) {
          if (security && challenge && !security.contextComplete) {
            emit("request.final-token.verify")
            try {
              await security.step(challenge)
            } catch (error) {
              const details = kerberosFailureDetails(error)
              emit(`request.final-token.failed ${details}`)
              throw new Error(`Kerberos token verification failed (${details}).`)
            }
          }
          emit(
            `request.finished status=${response.status} negotiated=${!!security} elapsedMs=${Date.now() - started}`
          )
          return response
        }
        if (challenge === undefined || round >= 3 || security?.contextComplete) {
          const reason =
            challenge === undefined
              ? "negotiate-not-offered"
              : round >= 3
                ? "round-limit"
                : "context-already-complete"
          emit(`request.stopped reason=${reason} round=${round} elapsedMs=${Date.now() - started}`)
          return response
        }
        let token: string
        try {
          if (!security) {
            emit("request.context.create")
            security = await createContext()
          }
          token = await security.step(challenge)
        } catch (error) {
          const details = kerberosFailureDetails(error)
          emit(`request.negotiation-failed round=${round} ${details}`)
          throw new Error(`Kerberos token generation failed (${details}).`)
        }
        if (!token) {
          emit("request.stopped reason=empty-token")
          throw new Error("Kerberos SSO produced no response to the SAP challenge.")
        }
        const cookies = new CookieJar()
        cookies.importCookies({ cookieHeader: context.client.session.cookieHeader() })
        cookies.applyResponseCookies(response.headers["set-cookie"])
        const cookieHeader = cookies.cookieHeader()
        context.client.session.importCookies({ cookieHeader, replace: true })
        request = withRequest(request, {
          headers: {
            Authorization: `Negotiate ${token}`,
            ...(cookieHeader ? { Cookie: cookieHeader } : {})
          }
        })
        emit(
          `request.retry nextRound=${round + 1} contextComplete=${security.contextComplete} cookiesPresent=${!!cookieHeader}`
        )
      }
    }
  }
}

export function createKerberosSessionOptions(
  options: CookieSessionOptions,
  baseUrl: string,
  createContext: () => Promise<KerberosContext>,
  trace: KerberosTrace = () => {}
) {
  trace("session.configured external=true basicAuth=false")
  const cookieOptions = createCookieSessionOptions({
    ...options,
    onStatefulSessionLost: async context => {
      trace(`session.stateful-lost reason=${context.reason}`)
      await options.onStatefulSessionLost?.(context)
    }
  })
  const provider = cookieOptions.session!
  return {
    ...cookieOptions,
    session: {
      ...provider,
      async renew(context: Parameters<typeof provider.renew>[0]) {
        trace(`session.renew.start reason=${context.reason}`)
        try {
          if (context.reason !== "initial-login") {
            const result = await provider.renew(context)
            trace(
              `session.renew.finished credentialsSupplied=${!!result} cookiesPresent=${!!result?.cookieHeader}`
            )
            return result
          }
          const cookieHeader = await options.loadCookies()
          trace(`session.initial cookiesPresent=${!!cookieHeader} nativeChallengeFallback=true`)
          if (cookieHeader) return { cookieHeader, replace: true }
          return {
            cookieHeader: "",
            replace: true,
            verified: true
          }
        } catch (error) {
          trace(`session.renew.failed ${kerberosFailureDetails(error)}`)
          throw error
        }
      }
    },
    extensions: [
      ...(cookieOptions.extensions || []),
      createNegotiateExtension(baseUrl, createContext, trace)
    ]
  }
}
