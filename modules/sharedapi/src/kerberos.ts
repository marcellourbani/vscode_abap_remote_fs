import {
  createCookieSessionOptions,
  withRequest,
  type AdtExtension,
  type AdtResponse,
  type CookieSessionOptions
} from "abap-adt-api"
import { CookieJar } from "abap-adt-api/build/AdtSession.js"
import { isHttpClientException } from "abap-adt-api/build/AdtHTTP.js"
import { kerberosFailureDetails, type KerberosContext, type KerberosTrace } from "./kerberosNative"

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
          if (security && challenge && !security.complete) {
            emit("request.final-token.verify")
            try {
              await security.step(challenge)
            } catch (error) {
              emit(`request.final-token.failed ${kerberosFailureDetails(error)}`)
              throw error
            }
          }
          emit(
            `request.finished status=${response.status} negotiated=${!!security} elapsedMs=${Date.now() - started}`
          )
          return response
        }
        if (challenge === undefined || round >= 3 || security?.complete) {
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
          emit(`request.negotiation-failed round=${round} ${kerberosFailureDetails(error)}`)
          throw error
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
          `request.retry nextRound=${round + 1} contextComplete=${security.complete} cookiesPresent=${!!cookieHeader}`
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
