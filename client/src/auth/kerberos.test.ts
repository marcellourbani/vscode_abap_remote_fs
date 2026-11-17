vi.mock("child_process", () => ({ execFile: vi.fn() }))
vi.mock("node:fs", () => ({ existsSync: vi.fn(() => true) }))

vi.mock("../config", () => ({ formatKey: (id: string) => id.toLowerCase() }))

vi.mock("../lib", () => ({
  PasswordVault: { get: vi.fn() },
  log: Object.assign(vi.fn(), { debug: vi.fn(), trace: vi.fn() })
}))

import { execFile } from "child_process"
import { ADTClient, type HttpClient } from "abap-adt-api"
import { CookieJar } from "abap-adt-api/build/AdtSession.js"
import { createAdtRequest } from "abap-adt-api/build/AdtExtensions.js"
import { HttpClientException } from "abap-adt-api/build/AdtHTTP.js"
import { PasswordVault, log } from "../lib"
import { buildKerberosAuth, createKerberosClientOptions } from "./kerberos"
import {
  kerberosBinaryPath,
  createNativeKerberosContext,
  createNegotiateExtension,
  createKerberosSessionOptions,
  kerberosService,
  kerberosFailureDetails,
  type KerberosContext
} from "vscode-abap-remote-fs-sharedapi"
import { existsSync } from "node:fs"
import { join } from "node:path"

type HttpClientOptions = Parameters<HttpClient["request"]>[0]

const SAP_URL = "https://sap.example.com"
const originalPlatform = process.platform

function mockVault(stored?: string[]) {
  const vault = {
    getPassword: vi.fn().mockResolvedValue(stored ? JSON.stringify(stored) : undefined),
    setPassword: vi.fn(),
    deletePassword: vi.fn()
  }
  vi.mocked(PasswordVault.get).mockReturnValue(vault as any)
  return vault
}

/** Make the PowerShell handshake answer with the given cookies */
function mockHandshake(cookies: string[], extra: Record<string, unknown> = {}) {
  const output = JSON.stringify({ method: "kerberos", status: 200, cookies, ...extra })
  vi.mocked(execFile).mockImplementation(((...args: any[]) => {
    const callback = args[args.length - 1]
    callback(null, output, "")
    return { stdin: { end: vi.fn() } }
  }) as any)
}

function handshakeScript() {
  const args = vi.mocked(execFile).mock.calls[0]?.[1] as string[]
  return args[args.length - 1]
}

beforeEach(() => {
  vi.mocked(execFile).mockReset()
  vi.mocked(log.trace).mockClear()
  vi.mocked(log.debug).mockClear()
  Object.defineProperty(process, "platform", { value: "win32" })
})

afterEach(() => {
  Object.defineProperty(process, "platform", { value: originalPlatform })
})

describe("Kerberos SSO handshake", () => {
  test("logs useful bootstrap stages without cookies, hostnames or certificate identities", async () => {
    mockVault()
    mockHandshake(["MYSAPSSO2=PRIVATE_COOKIE"], {
      method: "certificate",
      certSubject: "PRIVATE_CERTIFICATE",
      authHeader: "Negotiate PRIVATE_SERVER_TOKEN"
    })
    await buildKerberosAuth(
      "PRIVATE_CONNECTION",
      { spn: "HTTP/private.example.com" },
      "https://private.example.com",
      "100",
      false
    )
    const logs = JSON.stringify([vi.mocked(log.trace).mock.calls, vi.mocked(log.debug).mock.calls])
    expect(logs).toContain("powershell.authentication.success")
    expect(logs).toContain("cookieCount=1")
    expect(logs).not.toMatch(/PRIVATE_|private\.example\.com/)
  })

  test("redacts helper error text and challenge tokens in failures", async () => {
    mockVault()
    mockHandshake([], {
      error: "All SSO methods failed",
      phase1Status: 401,
      phase1Auth: "Negotiate PRIVATE_SERVER_TOKEN",
      certsFound: 2,
      certsTried: 2
    })
    const error = await buildKerberosAuth(
      "PRIVATE_CONNECTION",
      undefined,
      SAP_URL,
      "100",
      false
    ).catch(error => error as Error)
    expect(error).toBeInstanceOf(Error)
    expect(String(error)).toContain("HTTP 401")
    expect(String(error)).not.toContain("PRIVATE_")
    expect(JSON.stringify(vi.mocked(log.trace).mock.calls)).not.toContain("PRIVATE_")
  })

  test("does not expose malformed helper output or stderr", async () => {
    mockVault()
    vi.mocked(execFile).mockImplementation(((...args: any[]) => {
      args[args.length - 1](null, "PRIVATE_MALFORMED_OUTPUT", "PRIVATE_STDERR")
      return { stdin: { end: vi.fn() } }
    }) as any)
    await expect(
      buildKerberosAuth("PRIVATE_CONNECTION", undefined, SAP_URL, "100", false)
    ).rejects.toThrow("output was redacted")
    expect(JSON.stringify(vi.mocked(log.trace).mock.calls)).not.toContain("PRIVATE_")
  })

  test("sends an Accept header, which ADT requires", async () => {
    mockVault()
    mockHandshake(["MYSAPSSO2=ticket"])

    await buildKerberosAuth("DEV100", undefined, SAP_URL, "100", false)

    expect(handshakeScript()).toContain("$req.Accept = '*/*'")
  })
})

describe("vendored Kerberos runtime", () => {
  test("reports load stages without exposing local paths or native error text", async () => {
    const trace = vi.fn()
    const dlopen = vi.spyOn(process, "dlopen").mockImplementation(() => {
      throw Object.assign(new Error("PRIVATE_PATH PRIVATE_USER"), { code: "ERR_DLOPEN_FAILED" })
    })
    try {
      await expect(
        createNativeKerberosContext("PRIVATE_PATH", "HTTP/PRIVATE_HOST", trace)
      ).rejects.toThrow("Cannot load Kerberos SSO")
      const logs = JSON.stringify(trace.mock.calls)
      expect(logs).toContain("native.load.failed")
      expect(logs).toContain("ERR_DLOPEN_FAILED")
      expect(logs).not.toContain("PRIVATE_")
    } finally {
      dlopen.mockRestore()
    }
  })

  test("redacts native errors while retaining diagnostic codes", () => {
    expect(
      kerberosFailureDetails(new Error("user secret HTTP/private.example.com 0x8009030e"))
    ).toBe("category=error code=0x8009030e")
    expect(kerberosFailureDetails(new Error("cookie=secret token=secret /private/path"))).toBe(
      "category=error code=redacted"
    )
    expect(kerberosFailureDetails(Object.assign(new Error("private"), { code: "ENOENT" }))).toBe(
      "category=error code=ENOENT"
    )
  })

  test.each(["x64", "arm64", "s390x"])("selects the glibc Linux %s binary", architecture => {
    const report = vi.spyOn(process.report, "getReport").mockReturnValue({
      header: { glibcVersionRuntime: "2.28" }
    })
    try {
      expect(kerberosBinaryPath("vendor", "linux", architecture)).toBe(
        join("vendor", `linux-${architecture}`, "kerberos.node")
      )
    } finally {
      report.mockRestore()
    }
  })

  test("rejects musl rather than trying to load a glibc binary", () => {
    const report = vi.spyOn(process.report, "getReport").mockReturnValue({ header: {} })
    try {
      expect(() => kerberosBinaryPath("vendor", "linux", "x64")).toThrow("musl/Alpine")
    } finally {
      report.mockRestore()
    }
  })

  test("uses the native principal-name format for each platform", () => {
    expect(kerberosService(undefined, SAP_URL, "win32")).toBe("HTTP/sap.example.com")
    expect(kerberosService(undefined, SAP_URL, "linux")).toBe("HTTP@sap.example.com")
    expect(kerberosService({ spn: "HTTP/alias.example.com" }, SAP_URL, "darwin")).toBe(
      "HTTP@alias.example.com"
    )
    expect(() => kerberosService({ realm: "EXAMPLE.COM" }, SAP_URL, "linux")).toThrow(
      "OS Kerberos configuration"
    )
  })

  test.each([
    ["win32", "x64"],
    ["darwin", "x64"],
    ["darwin", "arm64"],
    ["freebsd", "x64"],
    ["freebsd", "arm64"]
  ])("selects the %s-%s binary", (platform, architecture) => {
    expect(kerberosBinaryPath("vendor", platform, architecture)).toBe(
      join("vendor", `${platform}-${architecture}`, "kerberos.node")
    )
  })

  test.each([
    ["win32", "arm64"],
    ["linux", "ia32"],
    ["aix", "ppc64"]
  ])("rejects an unavailable %s-%s binary", (platform, architecture) => {
    expect(() => kerberosBinaryPath("vendor", platform, architecture)).toThrow(
      "no bundled native binary"
    )
  })

  test("loads lazily and creates a separate security context per request", async () => {
    const initializeClient = vi.fn((_service, _options, callback) =>
      callback(null, {
        contextComplete: false,
        step: (_challenge: string, done: (error: null, token: string) => void) =>
          done(null, "fresh-token")
      })
    )
    const dlopen = vi.spyOn(process, "dlopen").mockImplementation(nativeModule => {
      Object.assign(nativeModule, { exports: { initializeClient } })
    })
    try {
      expect(dlopen).not.toHaveBeenCalled()
      const first = await createNativeKerberosContext("test-vendor", "HTTP/sap.example.com")
      const second = await createNativeKerberosContext("test-vendor", "HTTP/sap.example.com")
      await expect(first.step("")).resolves.toBe("fresh-token")
      expect(second).not.toBe(first)
      expect(dlopen).toHaveBeenCalledOnce()
      expect(initializeClient).toHaveBeenCalledTimes(2)
      expect(initializeClient.mock.calls[0]?.[1]).toEqual({ mechOID: 6 })
    } finally {
      dlopen.mockRestore()
    }
  })

  test("reports a missing binary without loading native code", async () => {
    vi.mocked(existsSync).mockReturnValueOnce(false)
    await expect(
      createNativeKerberosContext("missing-vendor", "HTTP/sap.example.com")
    ).rejects.toThrow("binary is missing")
  })
})

describe("Kerberos cookie-session options", () => {
  test("logs in through a challenge with no cookies and never logs the generated token", async () => {
    const debugCallback = vi.fn()
    const contexts: KerberosContext[] = []
    const options = createKerberosSessionOptions(
      {
        id: "test-native",
        loadCookies: async () => undefined,
        acquireCookies: async () => undefined
      },
      SAP_URL,
      async () => {
        const context = { complete: false, step: vi.fn().mockResolvedValue("private-token") }
        contexts.push(context)
        return context
      }
    )
    const requests: HttpClientOptions[] = []
    const httpClient: HttpClient = {
      request: async (request): ReturnType<HttpClient["request"]> => {
        requests.push(request)
        if (!request.headers?.Authorization)
          return {
            status: 401,
            statusText: "Unauthorized",
            headers: { "www-authenticate": "Negotiate" },
            body: ""
          }
        return { status: 200, statusText: "OK", headers: { "x-csrf-token": "csrf" }, body: "" }
      }
    }
    const client = new ADTClient(httpClient, "USER", "kerberos-sso", "100", "EN", {
      ...options,
      debugCallback
    })
    await client.login()
    expect(client.loggedin).toBe(true)
    expect(contexts).toHaveLength(1)
    expect(requests[1]?.headers?.Authorization).toBe("Negotiate private-token")
    expect(requests.every(request => request.auth === undefined)).toBe(true)
    expect(JSON.stringify(debugCallback.mock.calls)).not.toContain("private-token")
    await client.login()
    expect(contexts).toHaveLength(2)
  })

  test("uses stored cookies for initial login without a new handshake", async () => {
    mockVault(["MYSAPSSO2=ticket", "SAP_SESSIONID_DEV_100=abc"])
    const options = createKerberosClientOptions("DEV100", undefined, SAP_URL, "100", false)

    await expect(
      options.session?.renew({ reason: "initial-login", client: {} as any })
    ).resolves.toEqual({
      cookieHeader: "MYSAPSSO2=ticket; SAP_SESSIONID_DEV_100=abc",
      replace: true
    })
    expect(options.session?.id).toBe("kerberos:dev100")
    expect(execFile).not.toHaveBeenCalled()
  })

  test("can start native negotiation without stored cookies", async () => {
    mockVault()
    const options = createKerberosClientOptions("DEV100", undefined, SAP_URL, "100", false)

    await expect(
      options.session?.renew({ reason: "initial-login", client: {} as any })
    ).resolves.toEqual({ cookieHeader: "", replace: true, verified: true })
    expect(execFile).not.toHaveBeenCalled()
  })

  test("ADT requests carry the cookies and no Basic credentials", async () => {
    mockVault(["MYSAPSSO2=ticket"])
    const requests: HttpClientOptions[] = []
    const httpClient: HttpClient = {
      request: async request => {
        requests.push(request)
        return { status: 200, statusText: "OK", headers: { "x-csrf-token": "token" }, body: "" }
      }
    }
    const options = createKerberosClientOptions("DEV100", undefined, SAP_URL, "100", false)
    const client = new ADTClient(httpClient, "USER", "kerberos-sso", "100", "EN", options)

    await client.login()

    expect(requests.length).toBeGreaterThan(0)
    for (const request of requests) {
      expect(request.auth).toBeUndefined()
      expect(request.headers?.Authorization).toBeUndefined()
      expect(request.headers?.Cookie).toContain("MYSAPSSO2=ticket")
    }
  })
})

describe("request-local SPNEGO negotiation", () => {
  function requestContext(method: "GET" | "POST" = "GET") {
    return {
      client: { session: new CookieJar() } as any,
      request: createAdtRequest({
        url: "/sap/bc/adt/test",
        method,
        body: method === "POST" ? "unchanged-body" : undefined,
        headers: { "x-csrf-token": "csrf" },
        session: "stateful" as any,
        requestNumber: 1
      }),
      attempt: 1,
      isLogin: false,
      isStateful: true
    }
  }

  const challenge = (value = "Negotiate") => ({
    status: 401,
    statusText: "Unauthorized",
    headers: { "www-authenticate": value, "set-cookie": ["route=one; Path=/"] },
    body: ""
  })
  const success = { status: 200, statusText: "OK", headers: {}, body: "result" }

  test("correlates negotiation stages without logging URL, tokens, body or cookie values", async () => {
    const trace = vi.fn()
    const extension = createNegotiateExtension(
      "https://private.example.com",
      async () => ({
        complete: false,
        step: vi.fn().mockResolvedValue("PRIVATE_CLIENT_TOKEN")
      }),
      trace
    )
    const context = requestContext("POST")
    context.request = {
      ...context.request,
      url: "/PRIVATE_PATH?q=PRIVATE_QUERY",
      body: "PRIVATE_BODY"
    }
    context.client.session.importCookies({ cookieHeader: "secret=PRIVATE_COOKIE" })
    const serverToken = Buffer.from("PRIVATE_SERVER_TOKEN").toString("base64")
    const next = vi
      .fn()
      .mockResolvedValueOnce(challenge(`Negotiate ${serverToken}`))
      .mockResolvedValueOnce(success)
    await extension.handle(context, next)
    const logs = trace.mock.calls.map(([message]) => message).join("\n")
    expect(logs).toContain("request.start method=POST")
    expect(logs).toContain("request.response round=0 status=401")
    expect(logs).toContain("request.retry nextRound=1")
    expect(logs).toContain("request.finished status=200")
    expect(logs).not.toMatch(/PRIVATE_|private\.example\.com/)
    expect(logs).not.toContain(serverToken)
    expect(new Set(logs.match(/request=\d+/g)).size).toBe(1)
  })

  test("answers a rejected POST without losing its body, CSRF token or routing cookie", async () => {
    const step = vi.fn().mockResolvedValue("fresh-token")
    const extension = createNegotiateExtension(SAP_URL, async () => ({ complete: false, step }))
    const next = vi.fn().mockResolvedValueOnce(challenge()).mockResolvedValueOnce(success)
    await expect(extension.handle(requestContext("POST"), next)).resolves.toBe(success)
    expect(next.mock.calls[1]?.[0]).toMatchObject({
      method: "POST",
      body: "unchanged-body",
      headers: {
        Authorization: "Negotiate fresh-token",
        "x-csrf-token": "csrf",
        Cookie: "route=one"
      }
    })
  })

  test("handles Axios-style thrown 401 responses", async () => {
    const extension = createNegotiateExtension(SAP_URL, async () => ({
      complete: false,
      step: vi.fn().mockResolvedValue("token")
    }))
    const next = vi
      .fn()
      .mockRejectedValueOnce(
        new HttpClientException("401", undefined, 401, undefined, { url: "/test" }, challenge())
      )
      .mockResolvedValueOnce(success)
    await expect(extension.handle(requestContext(), next)).resolves.toBe(success)
  })

  test("continues a multi-round exchange in the same context", async () => {
    const step = vi.fn().mockResolvedValueOnce("first").mockResolvedValueOnce("second")
    const createContext = vi.fn(async () => ({ complete: false, step }))
    const extension = createNegotiateExtension(SAP_URL, createContext)
    const next = vi
      .fn()
      .mockResolvedValueOnce(challenge('Basic realm="SAP", Negotiate'))
      .mockResolvedValueOnce(challenge("Negotiate c2VydmVy"))
      .mockResolvedValueOnce(success)
    await extension.handle(requestContext(), next)
    expect(step.mock.calls).toEqual([[""], ["c2VydmVy"]])
    expect(createContext).toHaveBeenCalledOnce()
  })

  test("limits repeated challenges", async () => {
    const step = vi.fn().mockResolvedValue("token")
    const extension = createNegotiateExtension(SAP_URL, async () => ({ complete: false, step }))
    const next = vi.fn().mockResolvedValue(challenge())
    await extension.handle(requestContext(), next)
    expect(next).toHaveBeenCalledTimes(4)
    expect(step).toHaveBeenCalledTimes(3)
  })

  test("verifies the final server token on a successful response", async () => {
    const step = vi.fn().mockResolvedValue("token")
    const extension = createNegotiateExtension(SAP_URL, async () => ({ complete: false, step }))
    const next = vi
      .fn()
      .mockResolvedValueOnce(challenge())
      .mockResolvedValueOnce({
        ...success,
        headers: { "www-authenticate": "Negotiate c2VydmVy" }
      })
    await extension.handle(requestContext(), next)
    expect(step.mock.calls).toEqual([[""], ["c2VydmVy"]])
  })

  test("uses separate contexts for concurrent requests", async () => {
    const contexts: KerberosContext[] = []
    const extension = createNegotiateExtension(SAP_URL, async () => {
      const context = { complete: false, step: vi.fn().mockResolvedValue("token") }
      contexts.push(context)
      return context
    })
    const next = () => vi.fn().mockResolvedValueOnce(challenge()).mockResolvedValueOnce(success)
    await Promise.all([
      extension.handle(requestContext(), next()),
      extension.handle(requestContext(), next())
    ])
    expect(contexts).toHaveLength(2)
    expect(contexts[0]).not.toBe(contexts[1])
  })

  test("does not negotiate Basic-only failures or successful requests", async () => {
    const createContext = vi.fn()
    const extension = createNegotiateExtension(SAP_URL, createContext)
    await extension.handle(
      requestContext(),
      vi.fn().mockResolvedValue(challenge('Basic realm="SAP"'))
    )
    await extension.handle(requestContext(), vi.fn().mockResolvedValue(success))
    expect(createContext).not.toHaveBeenCalled()
  })

  test("rejects requests to another origin before generating a token", async () => {
    const createContext = vi.fn()
    const extension = createNegotiateExtension(SAP_URL, createContext)
    const context = requestContext()
    context.request = { ...context.request, url: "https://other.example.com/test" }
    const next = vi.fn()
    await expect(extension.handle(context, next)).rejects.toThrow("configured SAP origin")
    expect(next).not.toHaveBeenCalled()
    expect(createContext).not.toHaveBeenCalled()
  })
})
