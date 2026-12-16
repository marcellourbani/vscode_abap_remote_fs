import type { CancellationToken } from "vscode"
import { AdtErrorException, fromError } from "abap-adt-api"
import { HttpClientException } from "abap-adt-api/build/AdtHTTP"
import { ClassRunService } from "./classRunService"

vi.mock("../lib", () => ({ caughtToString: (error: Error) => error.message }))

function fakeToken() {
  let cancel = () => {}
  const token = {
    isCancellationRequested: false,
    onCancellationRequested: (listener: () => void) => {
      cancel = listener
      return { dispose: vi.fn() }
    }
  } as unknown as CancellationToken
  return { token, cancel: () => cancel() }
}

function deferred() {
  let resolve!: (output: string) => void
  let reject!: (error: Error) => void
  const promise = new Promise<string>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe("ClassRunService", () => {
  let service: ClassRunService

  beforeEach(() => {
    vi.useFakeTimers()
    service = new ClassRunService()
  })

  afterEach(() => vi.useRealTimers())

  it("returns the output when the class finishes within the wait", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => "Hello")

    const run = await service.waitFor(runId, 5, fakeToken().token)

    expect(run).toMatchObject({ status: "completed", output: "Hello", className: "ZCL_DEMO" })
  })

  it("returns a running run after the wait and keeps the eventual result", async () => {
    const execution = deferred()
    const execute = vi.fn(() => execution.promise)
    const runId = service.start("dev100", "ZCL_DEMO", execute)

    const waiting = service.waitFor(runId, 2, fakeToken().token)
    await vi.advanceTimersByTimeAsync(2000)
    expect((await waiting).status).toBe("running")

    execution.resolve("Done")
    await vi.advanceTimersByTimeAsync(0)
    expect(service.get(runId)).toMatchObject({ status: "completed", output: "Done" })
    expect(execute).toHaveBeenCalledTimes(1)
  })

  it("stops waiting on cancellation without stopping the run", async () => {
    const execution = deferred()
    const { token, cancel } = fakeToken()
    const runId = service.start("dev100", "ZCL_DEMO", () => execution.promise)

    const waiting = service.waitFor(runId, 30, token)
    cancel()
    expect((await waiting).status).toBe("running")

    execution.resolve("Still finished")
    await vi.advanceTimersByTimeAsync(0)
    expect(service.get(runId).output).toBe("Still finished")
  })

  it("records failures", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => {
      throw new Error("Class not active")
    })

    const run = await service.waitFor(runId, 5, fakeToken().token)

    expect(run).toMatchObject({ status: "failed", error: "Class not active" })
  })

  it("includes the HTTP status and SAP message for ADT errors", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => {
      throw AdtErrorException.create(
        400,
        {},
        "ExceptionResourceNotFound",
        "Class not found",
        undefined,
        undefined,
        "Class ZCL_DEMO does not exist"
      )
    })

    const run = await service.waitFor(runId, 5, fakeToken().token)

    expect(run.error).toBe("HTTP 400: Class ZCL_DEMO does not exist")
  })

  it("truncates very long output", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => "x".repeat(200_001))

    const run = await service.waitFor(runId, 5, fakeToken().token)

    expect(run.output).toHaveLength(200_000)
    expect(run.truncated).toBe(true)
  })

  it("limits the number of pending runs", () => {
    for (let i = 0; i < 10; i++) service.start("dev100", "ZCL_DEMO", () => deferred().promise)
    const execute = vi.fn()

    expect(() => service.start("dev100", "ZCL_DEMO", execute)).toThrow("still pending")
    expect(execute).not.toHaveBeenCalled()
  })

  it("forgets finished runs after 90 minutes but keeps pending ones", async () => {
    const pendingId = service.start("dev100", "ZCL_SLOW", () => deferred().promise)
    const finishedId = service.start("dev100", "ZCL_FAST", async () => "Done")
    await vi.advanceTimersByTimeAsync(0)

    await vi.advanceTimersByTimeAsync(90 * 60 * 1000)

    expect(() => service.get(finishedId)).toThrow("not found")
    expect(service.get(pendingId).status).toBe("running")
  })

  it("keeps only the 20 most recent finished runs", async () => {
    const runIds: string[] = []
    for (let i = 0; i < 21; i++) {
      runIds.push(service.start("dev100", "ZCL_DEMO", async () => `Run ${i}`))
      await vi.advanceTimersByTimeAsync(1)
    }

    expect(() => service.get(runIds[0])).toThrow("not found")
    expect(service.get(runIds[20]).output).toBe("Run 20")
  })

  it("returns finished snapshots immediately and rejects waiting on unknown IDs", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => "Done")
    await vi.advanceTimersByTimeAsync(0)
    const snapshot = await service.waitFor(runId, 10, fakeToken().token)
    snapshot.output = "Changed locally"
    expect(service.get(runId).output).toBe("Done")
    expect(vi.getTimerCount()).toBe(0)
    await expect(service.waitFor("unknown", 10, fakeToken().token)).rejects.toThrow("not found")
  })

  it("falls back to the ADT message when no localized message exists", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => {
      throw AdtErrorException.create(403, {}, "Forbidden", "Not authorized")
    })
    expect((await service.waitFor(runId, 10, fakeToken().token)).error).toBe(
      "HTTP 403: Not authorized"
    )
  })

  it.each([undefined, "", "   ", "Backend unavailable", "x".repeat(2_001)])(
    "preserves HTTP errors and bounds response bodies (%s)",
    async body => {
      const parent = new HttpClientException(
        "Request failed",
        undefined,
        401,
        undefined,
        { url: "/test", method: "POST" },
        { status: 401, statusText: "Unauthorized", headers: {}, body: body as string }
      )
      const runId = service.start("dev100", "ZCL_DEMO", async () => {
        throw fromError(parent)
      })
      const run = await service.waitFor(runId, 10, fakeToken().token)
      const suffix = body?.trim() ? `\n${body.trim().slice(0, 2_000)}` : ""
      expect(run.error).toBe(`HTTP 401: Request failed${suffix}`)
    }
  )

  it("handles HTTP errors without a response", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => {
      throw fromError(
        new HttpClientException("Connection reset", "ECONNRESET", undefined, undefined, {
          url: "/test",
          method: "POST"
        })
      )
    })
    expect((await service.waitFor(runId, 10, fakeToken().token)).error).toBe(
      "HTTP 0: Connection reset"
    )
  })

  it("does not truncate output at exactly the limit and cleans up the wait timer", async () => {
    const runId = service.start("dev100", "ZCL_DEMO", async () => "x".repeat(200_000))
    const run = await service.waitFor(runId, 10, fakeToken().token)
    expect(run.output).toHaveLength(200_000)
    expect(run.truncated).toBeUndefined()
    expect(run.finishedAt).toBeGreaterThanOrEqual(run.startedAt)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("allows another run after a pending run finishes", async () => {
    const execution = deferred()
    service.start("dev100", "ZCL_DEMO", () => execution.promise)
    for (let index = 1; index < 10; index++) {
      service.start("dev100", "ZCL_DEMO", () => deferred().promise)
    }
    execution.resolve("Done")
    await vi.advanceTimersByTimeAsync(0)
    expect(() => service.start("dev100", "ZCL_DEMO", () => deferred().promise)).not.toThrow()
  })

  it("throws for unknown run IDs", () => {
    expect(() => service.get("unknown")).toThrow("Class run unknown not found")
  })
})
