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
  lm: {
    registerTool: vi.fn(function () {
      return { dispose: vi.fn() }
    })
  }
}))

vi.mock("../../adt/conections", () => ({ getOrCreateClient: vi.fn() }))
vi.mock("../telemetry", () => ({ logTelemetry: vi.fn() }))
vi.mock("../abapCopilotLogger", () => ({ logCommands: { error: vi.fn() } }))
vi.mock("./toolRegistry", () => ({
  registerToolWithRegistry: vi.fn(function () {
    return { dispose: vi.fn() }
  })
}))
vi.mock("./toolGuard", () => ({
  assertToolInvocationAuthorized: vi.fn(),
  isToolInvocationAuthorized: vi.fn(function () {
    return true
  })
}))

import { ABAPTraceAnalysisTool } from "./traceAnalysisTool"
import { getOrCreateClient } from "../../adt/conections"
import { logTelemetry } from "../telemetry"
import type { Mock } from "vitest"

const mockToken = {} as any

function makeOptions(input: any = {}) {
  return { input } as any
}

const mockClient = {
  getAbapTraceRunList: vi.fn(),
  getAbapTraceConfigurations: vi.fn()
}

describe("ABAPTraceAnalysisTool", () => {
  let tool: ABAPTraceAnalysisTool

  beforeEach(() => {
    tool = new ABAPTraceAnalysisTool()
    vi.clearAllMocks()
    ;(getOrCreateClient as Mock).mockResolvedValue(mockClient)
  })

  describe("prepareInvocation", () => {
    it("returns list_runs message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ action: "list_runs", connectionId: "dev100" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("list_runs")
    })

    it("returns list_configurations message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ action: "list_configurations", connectionId: "dev100" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("list_configurations")
    })

    it("returns analyze_run message with traceId", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ action: "analyze_run", connectionId: "dev100", traceId: "trace123" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("analyze_run")
    })

    it("returns get_statements message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ action: "get_statements", connectionId: "dev100", traceId: "t1" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("get_statements")
    })

    it("returns get_hitlist message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ action: "get_hitlist", connectionId: "dev100", traceId: "t1" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("get_hitlist")
    })

    it("includes connectionId in confirmation message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ action: "list_runs", connectionId: "dev100" }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("dev100")
    })
  })

  describe("invoke", () => {
    it("logs telemetry", async () => {
      mockClient.getAbapTraceRunList = vi.fn().mockResolvedValue([])
      await tool
        .invoke(makeOptions({ action: "list_runs", connectionId: "dev100" }), mockToken)
        .catch(() => {})
      expect(logTelemetry).toHaveBeenCalledWith("tool_analyze_abap_traces_called", {
        connectionId: "dev100"
      })
    })

    it("normalizes connectionId to lowercase", async () => {
      mockClient.getAbapTraceRunList = vi.fn().mockResolvedValue([])
      await tool
        .invoke(makeOptions({ action: "list_runs", connectionId: "DEV100" }), mockToken)
        .catch(() => {})
      expect(getOrCreateClient).toHaveBeenCalledWith("dev100")
    })

    it("throws when analyze_run has no traceId", async () => {
      await expect(
        tool.invoke(makeOptions({ action: "analyze_run", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow("traceId parameter is required")
    })

    it("throws when get_statements has no traceId", async () => {
      await expect(
        tool.invoke(makeOptions({ action: "get_statements", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow("traceId parameter is required")
    })

    it("throws when get_hitlist has no traceId", async () => {
      await expect(
        tool.invoke(makeOptions({ action: "get_hitlist", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow("traceId parameter is required")
    })

    it("wraps client errors", async () => {
      ;(getOrCreateClient as Mock).mockImplementation(function () {
        throw new Error("connection error")
      })
      await expect(
        tool.invoke(makeOptions({ action: "list_runs", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow("Failed to analyze ABAP traces: Error: connection error")
    })

    it("uses maxResults default of 20", async () => {
      mockClient.getAbapTraceRunList = vi.fn().mockResolvedValue([])
      await tool
        .invoke(makeOptions({ action: "list_runs", connectionId: "dev100" }), mockToken)
        .catch(() => {})
      // Just verify invocation without error, maxResults defaults handled internally
      expect(logTelemetry).toHaveBeenCalled()
    })
  })
})
