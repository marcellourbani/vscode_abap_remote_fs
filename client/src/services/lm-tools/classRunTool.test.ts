vi.mock("vscode", () => ({
  LanguageModelToolResult: vi.fn().mockImplementation(function (parts: any[]) {
    return { parts }
  }),
  LanguageModelTextPart: vi.fn().mockImplementation(function (text: string) {
    return { text }
  }),
  MarkdownString: vi.fn().mockImplementation(function (text: string) {
    return { text }
  }),
  workspace: {
    getConfiguration: vi.fn(),
    onDidChangeConfiguration: vi.fn(function () {
      return { dispose: vi.fn() }
    })
  }
}))
vi.mock("../telemetry", () => ({ logTelemetry: vi.fn() }))
vi.mock("./toolRegistry", () => ({
  registerToolWithRegistry: vi.fn(function () {
    return { dispose: vi.fn() }
  })
}))
vi.mock("./toolGuard", () => ({ assertToolInvocationAuthorized: vi.fn() }))
vi.mock("../../adt/conections", () => ({ getOrCreateClient: vi.fn() }))
vi.mock("../../config", () => ({ formatKey: (key: string) => key.toLowerCase() }))
vi.mock("../../context", () => ({ setContext: vi.fn() }))
vi.mock("../sapSystemInfo", () => ({ getSAPSystemInfo: vi.fn() }))
vi.mock("../../lib", () => ({ caughtToString: (error: Error) => error.message }))

import * as vscode from "vscode"
import { ClassRunTool, registerClassRunTool } from "./classRunTool"
import { ClassRunService } from "../classRunService"
import { assertToolInvocationAuthorized } from "./toolGuard"
import { getOrCreateClient } from "../../adt/conections"
import { getSAPSystemInfo } from "../sapSystemInfo"
import { setContext } from "../../context"
import type { Mock } from "vitest"

const mockToken = {
  isCancellationRequested: false,
  onCancellationRequested: vi.fn(() => ({ dispose: vi.fn() }))
} as any
const runClass = vi.fn()
let settings: Record<string, unknown>

function makeOptions(input: any) {
  return { input } as any
}

function mockCategory(category: string | undefined) {
  ;(getSAPSystemInfo as Mock).mockResolvedValue({
    currentClient: category === undefined ? null : { category }
  })
}

async function invokeText(tool: ClassRunTool, input: any): Promise<string> {
  const result: any = await tool.invoke(makeOptions(input), mockToken)
  return result.parts[0].text
}

describe("ClassRunTool", () => {
  let tool: ClassRunTool
  const run = { action: "run", connectionId: "DEV100", className: "zcl_demo_report" }

  beforeEach(() => {
    vi.clearAllMocks()
    settings = {
      enabled: true,
      allowedClasses: { dev100: ["ZCL_DEMO_REPORT"] },
      inlineWaitSeconds: 10
    }
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: (key: string, fallback: unknown) => settings[key] ?? fallback
    })
    mockCategory("Test")
    ;(getOrCreateClient as Mock).mockResolvedValue({ runClass })
    runClass.mockResolvedValue("Hello from ABAP")
    tool = new ClassRunTool()
  })

  describe("prepareInvocation", () => {
    it("describes a run with class and connection", async () => {
      const result: any = await tool.prepareInvocation(makeOptions(run), mockToken)
      expect(result.invocationMessage).toBe("Running ABAP class zcl_demo_report on DEV100")
      expect(result.confirmationMessages.title).toBe("Run ABAP Class")
    })

    it("describes a status check with the run ID", async () => {
      const result: any = await tool.prepareInvocation(
        makeOptions({ action: "status", connectionId: "dev100", runId: "abc" }),
        mockToken
      )
      expect(result.invocationMessage).toBe("Checking class run abc on dev100")
    })
  })

  describe("invoke - run", () => {
    it("runs the class on the normalized connection and returns its output", async () => {
      const text = await invokeText(tool, run)

      expect(getOrCreateClient).toHaveBeenCalledWith("dev100")
      expect(runClass).toHaveBeenCalledWith("ZCL_DEMO_REPORT")
      expect(text).toContain("ZCL_DEMO_REPORT has been triggered on dev100")
      expect(text).toContain("SAP responded after 0 seconds")
      expect(text).toContain("SAP says:\nHello from ABAP")
    })

    it("checks authorization first", async () => {
      ;(assertToolInvocationAuthorized as Mock).mockImplementationOnce(() => {
        throw new Error("Unauthorized")
      })
      await expect(tool.invoke(makeOptions(run), mockToken)).rejects.toThrow("Unauthorized")
      expect(runClass).not.toHaveBeenCalled()
    })

    it("tells the AI to ask the user when the tool is disabled", async () => {
      settings.enabled = false
      const error = await tool.invoke(makeOptions(run), mockToken).catch(e => e)
      expect(error.message).toContain("Ask the user to enable it")
      expect(error.message).not.toContain("abapfs.classRun")
      expect(getSAPSystemInfo).not.toHaveBeenCalled()
    })

    it("requires connectionId and className", async () => {
      await expect(
        tool.invoke(makeOptions({ action: "run", className: "ZCL_DEMO_X" }), mockToken)
      ).rejects.toThrow("connectionId is required")
      await expect(
        tool.invoke(makeOptions({ action: "run", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow("className is required")
    })

    it.each(["ZCL_DEMO_*", "ZCL DEMO", "https://example.com"])(
      "rejects class name %s",
      async className => {
        await expect(tool.invoke(makeOptions({ ...run, className }), mockToken)).rejects.toThrow(
          "Invalid class name"
        )
        expect(runClass).not.toHaveBeenCalled()
      }
    )

    it.each([
      ["no entry for the system", { qas200: ["ZCL_DEMO_REPORT"] }],
      ["an empty list", { dev100: [] }],
      ["a different class", { dev100: ["ZCL_DEMO_OTHER"] }],
      ["a wildcard", { dev100: ["ZCL_DEMO_*"] }],
      ["a bare star", { dev100: ["*"] }]
    ])("rejects classes when the allowlist has %s", async (_case, allowedClasses) => {
      settings.allowedClasses = allowedClasses
      const error = await tool.invoke(makeOptions(run), mockToken).catch(e => e)
      expect(error.message).toContain("Ask the user to allow it")
      expect(error.message).not.toContain("abapfs.classRun")
      expect(runClass).not.toHaveBeenCalled()
    })

    it("matches allowlist entries case-insensitively", async () => {
      settings.allowedClasses = { DEV100: ["zcl_demo_report"] }
      await invokeText(tool, run)
      expect(runClass).toHaveBeenCalled()
    })

    it.each(["Production", "P", undefined])("blocks client category %s", async category => {
      mockCategory(category)
      await expect(tool.invoke(makeOptions(run), mockToken)).rejects.toThrow("production")
      expect(runClass).not.toHaveBeenCalled()
    })

    it("returns a run ID when the class outlasts the wait", async () => {
      vi.useFakeTimers()
      try {
        runClass.mockReturnValue(new Promise(() => {}))
        const pending = invokeText(tool, run)
        await vi.advanceTimersByTimeAsync(10_000)
        const text = await pending
        expect(text).toContain("No response from SAP yet after 10 seconds")
        expect(text).toContain('action "status"')
      } finally {
        vi.useRealTimers()
      }
    })

    it("waits at least 10 seconds even if the setting is lower", async () => {
      vi.useFakeTimers()
      try {
        settings.inlineWaitSeconds = 1
        let finish!: (output: string) => void
        runClass.mockReturnValue(new Promise(resolve => (finish = resolve)))
        const pending = invokeText(tool, run)
        await vi.advanceTimersByTimeAsync(5_000)
        finish("Done in 5 seconds")
        expect(await pending).toContain("Done in 5 seconds")
      } finally {
        vi.useRealTimers()
      }
    })

    it("rejects unknown actions before contacting SAP", async () => {
      await expect(
        tool.invoke(makeOptions({ action: "invalid", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow("Unknown action")
      expect(getSAPSystemInfo).not.toHaveBeenCalled()
    })

    it("labels truncated output", async () => {
      runClass.mockResolvedValue("x".repeat(200_001))
      const text = await invokeText(tool, run)
      expect(text).toContain("[Output truncated to the first 200,000 characters]")
      expect(text).not.toContain("x".repeat(200_001))
    })

    it.each(["systemInfo", "login"])("propagates %s failures without execution", async stage => {
      const failure = new Error("Initialization cancelled")
      if (stage === "systemInfo") (getSAPSystemInfo as Mock).mockRejectedValueOnce(failure)
      else (getOrCreateClient as Mock).mockRejectedValueOnce(failure)
      await expect(tool.invoke(makeOptions(run), mockToken)).rejects.toThrow(failure)
      expect(runClass).not.toHaveBeenCalled()
    })

    it.each([10, 3600, 7200])("bounds configured waits of %s seconds", async configured => {
      vi.useFakeTimers()
      try {
        settings.inlineWaitSeconds = configured
        runClass.mockReturnValue(new Promise(() => {}))
        let returned = false
        const pending = invokeText(tool, run).then(text => {
          returned = true
          return text
        })
        const expected = Math.min(configured, 3600)
        await vi.advanceTimersByTimeAsync(expected * 1000 - 1)
        expect(returned).toBe(false)
        await vi.advanceTimersByTimeAsync(1)
        expect(await pending).toContain(`after ${expected} seconds`)
        expect(runClass).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it("reports failures without retrying", async () => {
      runClass.mockRejectedValue(new Error("Class not active"))
      const text = await invokeText(tool, run)
      expect(text).toContain("The request failed after 0 seconds")
      expect(text).toContain("Class not active")
      expect(runClass).toHaveBeenCalledTimes(1)
    })
  })

  describe("invoke - status", () => {
    it("returns the result of an earlier run without running again", async () => {
      const service = new ClassRunService()
      tool = new ClassRunTool(service)
      const runId = service.start("dev100", "ZCL_DEMO_REPORT", async () => "Done")
      await service.waitFor(runId, 1, mockToken)

      const text = await invokeText(tool, { action: "status", connectionId: "DEV100", runId })

      expect(text).toContain("SAP says:\nDone")
      expect(getSAPSystemInfo).not.toHaveBeenCalled()
      expect(runClass).not.toHaveBeenCalled()
    })

    it("reports how long a run has been going on each status check", async () => {
      vi.useFakeTimers()
      try {
        const service = new ClassRunService()
        tool = new ClassRunTool(service)
        let finish!: (output: string) => void
        const runId = service.start(
          "dev100",
          "ZCL_DEMO_REPORT",
          () => new Promise(resolve => (finish = resolve))
        )
        const status = { action: "status", connectionId: "dev100", runId }

        await vi.advanceTimersByTimeAsync(25_000)
        expect(await invokeText(tool, status)).toContain(
          "No response from SAP yet after 25 seconds"
        )

        await vi.advanceTimersByTimeAsync(35_000)
        finish("Done")
        await vi.advanceTimersByTimeAsync(0)
        await vi.advanceTimersByTimeAsync(30_000)
        expect(await invokeText(tool, status)).toContain("SAP responded after 60 seconds")
      } finally {
        vi.useRealTimers()
      }
    })

    it("rejects a run ID from another connection", async () => {
      const service = new ClassRunService()
      tool = new ClassRunTool(service)
      const runId = service.start("dev100", "ZCL_DEMO_REPORT", async () => "Done")

      await expect(
        tool.invoke(makeOptions({ action: "status", connectionId: "qas200", runId }), mockToken)
      ).rejects.toThrow("belongs to connection dev100")
    })

    it("requires a runId", async () => {
      await expect(
        tool.invoke(makeOptions({ action: "status", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow("runId is required")
    })

    it("rejects status checks when the tool is disabled", async () => {
      settings.enabled = false
      await expect(
        tool.invoke(
          makeOptions({ action: "status", connectionId: "dev100", runId: "abc" }),
          mockToken
        )
      ).rejects.toThrow("disabled")
    })
  })

  describe("registerClassRunTool", () => {
    it("syncs the visibility context now and when the setting changes", () => {
      const context = { subscriptions: [] as any[] } as any
      registerClassRunTool(context)
      expect(setContext).toHaveBeenLastCalledWith("abapfs:classRunEnabled", true)

      settings.enabled = false
      const listener = (vscode.workspace.onDidChangeConfiguration as Mock).mock.calls[0][0]
      listener({ affectsConfiguration: (key: string) => key === "abapfs.classRun.enabled" })

      expect(setContext).toHaveBeenLastCalledWith("abapfs:classRunEnabled", false)
      expect(context.subscriptions).toHaveLength(2)
      const calls = (setContext as Mock).mock.calls.length
      listener({ affectsConfiguration: () => false })
      expect(setContext).toHaveBeenCalledTimes(calls)
    })
  })
})
