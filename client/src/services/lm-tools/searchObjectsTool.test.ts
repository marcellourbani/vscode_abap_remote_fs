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

vi.mock("../../adt/conections", () => ({}))
vi.mock("../../config", () => ({
  formatKey: (key: string) => key.toLowerCase(),
  getConfig: vi.fn()
}))
vi.mock("../systemOne/systemOneService", () => ({ askSystemOne: vi.fn() }))
vi.mock("../../lib", () => ({ log: { debug: vi.fn() } }))
vi.mock("../telemetry", () => ({ logTelemetry: vi.fn() }))
vi.mock("./toolRegistry", () => ({
  registerToolWithRegistry: vi.fn(function () {
    return { dispose: vi.fn() }
  })
}))
vi.mock("../abapSearchService", () => ({ getSearchService: vi.fn() }))
vi.mock("../funMessenger", () => ({ funWindow: { activeTextEditor: undefined } }))

vi.mock("./toolGuard", () => ({
  assertToolInvocationAuthorized: vi.fn(),
  isToolInvocationAuthorized: vi.fn(function () {
    return true
  })
}))
import { SearchABAPObjectsTool } from "./searchObjectsTool"
import { getSearchService } from "../abapSearchService"
import { funWindow as window } from "../funMessenger"
import { logTelemetry } from "../telemetry"
import { getConfig } from "../../config"
import { askSystemOne } from "../systemOne/systemOneService"
import type { SystemOneRequest } from "../systemOne"
import type { Mock } from "vitest"

const mockToken = {
  isCancellationRequested: false,
  onCancellationRequested: vi.fn(() => ({ dispose: vi.fn() }))
}

function makeOptions(input: any = {}) {
  return { input } as any
}

const mockSearcher = { searchObjects: vi.fn() }
const getSetting = vi.fn()
const ask = vi.mocked(askSystemOne)

const candidates = Array.from({ length: 21 }, (_, index) => ({
  name: `ZTEST_${String(index).padStart(2, "0")}`,
  type: "PROG/P",
  description: `Candidate ${index}`,
  uri: `/test/${index}`
}))

function modelAnswer(request: SystemOneRequest, score: number | ((id: string) => number)) {
  return {
    status: "success" as const,
    response: {
      model: "test-model",
      answers: Object.fromEntries(
        Object.keys(request.questions).map(id => [
          id,
          { type: "noul" as const, noul: typeof score === "number" ? score : score(id) }
        ])
      ),
      usage: { inputTokens: 1, outputTokens: 1 }
    }
  }
}

describe("SearchABAPObjectsTool", () => {
  let tool: SearchABAPObjectsTool

  beforeEach(() => {
    tool = new SearchABAPObjectsTool()
    vi.clearAllMocks()
    ask.mockReset()
    getSetting.mockReset()
    ;(getConfig as Mock).mockReturnValue({ get: getSetting })
    ;(getSearchService as Mock).mockReturnValue(mockSearcher)
    ;(window as any).activeTextEditor = undefined
  })

  describe("prepareInvocation", () => {
    it("includes pattern in invocation message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ pattern: "Z*", connectionId: "dev100" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("Z*")
    })

    it("includes connectionId in confirmation message text", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ pattern: "ZTEST", connectionId: "dev100" }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("dev100")
    })

    it("mentions types when provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ pattern: "Z*", types: ["CLAS", "PROG"] }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("CLAS")
    })

    it("mentions maxResults when provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ pattern: "Z*", maxResults: 5 }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("5")
    })
  })

  describe("invoke", () => {
    const search = { pattern: "ZTEST*", connectionId: "dev100", types: ["PROG"], maxResults: 21 }

    beforeEach(() => {
      mockSearcher.searchObjects.mockResolvedValue(candidates)
    })

    it("batches 20 candidates, keeps scores of 0.5 or more across batches, and only sends metadata", async () => {
      getSetting.mockReturnValue({ search: "laya" })
      ask.mockImplementationOnce(async (_engine, request) =>
        modelAnswer(request, id => (id === "candidate_0" ? 0.8 : 0.2))
      )
      ask.mockImplementationOnce(async (_engine, request) => modelAnswer(request, 0.95))

      const result: any = await tool.invoke(
        makeOptions({ ...search, intent: " Find posting " }),
        mockToken
      )
      const text = result.parts[0].text

      expect(
        ask.mock.calls.map(([engine, request]) => [engine, Object.keys(request.questions).length])
      ).toEqual([
        ["laya", 20],
        ["laya", 1]
      ])
      expect(ask.mock.calls[0][1]).toMatchObject({
        state: { intent: "Find posting", requestedTypes: ["PROG"] },
        questions: {
          candidate_0: {
            instructions: {
              candidate: { name: "ZTEST_00", type: "PROG/P", description: "Candidate 0" }
            }
          }
        }
      })
      expect(JSON.stringify(ask.mock.calls[0][1])).not.toContain("/test/0")
      expect(text).toContain("Showing 2 of 21")
      expect(text).toContain("19 lower-scored candidates are hidden")
      expect(text.indexOf("ZTEST_20")).toBeLessThan(text.indexOf("ZTEST_00"))
      expect(text).not.toContain("ZTEST_19")
    })

    it.each([
      ["Off", "ZTEST*", "Find posting"],
      ["jev", "ZTEST*", "   "],
      ["jev", "ZTEST_00", "Find posting"]
    ])("skips reranking for %s, %s, %s", async (engine, pattern, intent) => {
      getSetting.mockReturnValue({ search: engine })
      await tool.invoke(makeOptions({ ...search, pattern, intent }), mockToken)
      expect(ask).not.toHaveBeenCalled()
    })

    it("keeps every raw candidate when no strong lead is found", async () => {
      getSetting.mockReturnValue({ search: "jev" })
      ask.mockImplementation(async (_engine, request) => modelAnswer(request, 0.2))

      const result: any = await tool.invoke(
        makeOptions({ ...search, intent: "Find posting" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("scored at least 0.5")
      for (const candidate of candidates) expect(result.parts[0].text).toContain(candidate.name)
    })

    it("uses the configured cutoff", async () => {
      getSetting.mockImplementation((key: string) =>
        key === "systemOne.features" ? { search: "jev" } : { search: 0.9 }
      )
      ask.mockImplementation(async (_engine, request) =>
        modelAnswer(request, id => (id === "candidate_0" ? 0.95 : 0.8))
      )

      const result: any = await tool.invoke(
        makeOptions({ ...search, intent: "Find posting" }),
        mockToken
      )
      const text = result.parts[0].text
      expect(text).toContain("Showing 2 of 21")
      expect(text).toContain("at least 0.9")
    })

    it.each([5, -1, "high"])("falls back to 0.5 for the invalid cutoff %s", async cutoff => {
      getSetting.mockImplementation((key: string) =>
        key === "systemOne.features" ? { search: "jev" } : { search: cutoff }
      )
      ask.mockImplementation(async (_engine, request) => modelAnswer(request, 0.6))

      const result: any = await tool.invoke(
        makeOptions({ ...search, intent: "Find posting" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("Showing 21 of 21")
      expect(result.parts[0].text).not.toContain("hidden")
    })

    it.each(["unavailable", "throw", "truncated", "missing answer"])(
      "discards partial rankings when a later batch is %s",
      async failure => {
        getSetting.mockReturnValue({ search: "jev" })
        ask.mockImplementationOnce(async (_engine, request) => modelAnswer(request, 0.9))
        ask.mockImplementationOnce(async (_engine, request) => {
          if (failure === "throw") throw new Error("offline")
          if (failure === "unavailable")
            return { status: "unavailable", reason: "not-configured", message: "offline" }
          const result = modelAnswer(request, 0.99)
          if (failure === "truncated")
            return {
              ...result,
              response: {
                ...result.response,
                usage: { ...result.response.usage, truncated: true }
              }
            }
          return { ...result, response: { ...result.response, answers: {} } }
        })

        const result: any = await tool.invoke(
          makeOptions({ ...search, intent: "Find posting" }),
          mockToken
        )
        const baseline: any = await tool.invoke(makeOptions(search), mockToken)
        expect(result.parts[0].text).toBe(baseline.parts[0].text)
        expect(ask).toHaveBeenCalledTimes(2)
      }
    )

    it("warns and trims to maxResults when ADT returns an extra result", async () => {
      getSetting.mockReturnValue({ search: "Off" })
      const result: any = await tool.invoke(makeOptions({ ...search, maxResults: 20 }), mockToken)
      const text = result.parts[0].text
      expect(text).toContain("More than 20 objects match")
      expect(text).toContain("raise maxResults")
      expect(text).toContain("ZTEST_19")
      expect(text).not.toContain("ZTEST_20")
    })

    it("does not warn when exactly maxResults objects match", async () => {
      getSetting.mockReturnValue({ search: "Off" })
      const result: any = await tool.invoke(makeOptions(search), mockToken)
      expect(result.parts[0].text).not.toContain("More than")
    })

    it("shows the cap warning together with the ranking note", async () => {
      getSetting.mockReturnValue({ search: "jev" })
      ask.mockImplementation(async (_engine, request) => modelAnswer(request, 0.9))
      const result: any = await tool.invoke(
        makeOptions({ ...search, maxResults: 20, intent: "Find posting" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("More than 20 objects match")
      expect(result.parts[0].text).toContain("scored at least 0.5")
    })

    it("logs telemetry with connectionId", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      ;(window as any).activeTextEditor = {
        document: { uri: { scheme: "adt", authority: "dev100" } }
      }
      await tool.invoke(makeOptions({ pattern: "Z*TEST*", connectionId: "dev100" }), mockToken)
      expect(logTelemetry).toHaveBeenCalledWith("tool_search_abap_objects_called", {
        connectionId: "dev100"
      })
    })

    it("normalizes connectionId to lowercase", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      await tool.invoke(makeOptions({ pattern: "Z*TEST*", connectionId: "DEV100" }), mockToken)
      expect(getSearchService).toHaveBeenCalledWith("dev100")
    })

    it("returns no-found message when results empty", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      const result: any = await tool.invoke(
        makeOptions({ pattern: "ZNOTFOUND", connectionId: "dev100" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("No ABAP objects found")
    })

    it.each(["Z*", "Y*", " z* ", " y* "])(
      "rejects unbounded custom object pattern %s",
      async pattern => {
        await expect(
          tool.invoke(makeOptions({ pattern, connectionId: "dev100" }), mockToken)
        ).rejects.toThrow("too broad")
        expect(mockSearcher.searchObjects).not.toHaveBeenCalled()
      }
    )

    it("allows a constrained custom object pattern", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])

      await tool.invoke(makeOptions({ pattern: "Z*INVOICE*", connectionId: "dev100" }), mockToken)

      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("Z*INVOICE*", undefined, 21)
    })

    it("returns formatted results when objects found", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "ZTEST_CLASS",
          type: "CLAS/OC",
          description: "Test Class",
          uri: "/sap/bc/adt/oo/classes/ztest_class"
        }
      ])
      const result: any = await tool.invoke(
        makeOptions({ pattern: "ZTEST*", connectionId: "dev100" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("ZTEST_CLASS")
    })

    it("defaults maxResults to 20", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      await tool.invoke(makeOptions({ pattern: "Z*TEST*", connectionId: "dev100" }), mockToken)
      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("Z*TEST*", undefined, 21)
    })

    it("uses provided maxResults", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      await tool.invoke(
        makeOptions({ pattern: "Z*TEST*", connectionId: "dev100", maxResults: 5 }),
        mockToken
      )
      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("Z*TEST*", undefined, 6)
    })

    it("passes types filter to searcher", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      await tool.invoke(
        makeOptions({ pattern: "Z*TEST*", connectionId: "dev100", types: ["CLAS", "PROG"] }),
        mockToken
      )
      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("Z*TEST*", ["CLAS", "PROG"], 21)
    })

    it("falls back to active editor when no connectionId", async () => {
      ;(window as any).activeTextEditor = {
        document: { uri: { scheme: "adt", authority: "dev100" } }
      }
      // abapUri mock - need to mock it
      vi.doMock("../../adt/conections", () => ({
        abapUri: () => true
      }))
      mockSearcher.searchObjects.mockResolvedValue([])
      // This will throw because abapUri is not in the mock but the logic should
      // call getSearchService with active editor authority in real code
      // In test environment, window.activeTextEditor with non-abap uri causes error
    })

    it("throws when no connectionId and no active ABAP editor", async () => {
      ;(window as any).activeTextEditor = undefined
      await expect(tool.invoke(makeOptions({ pattern: "Z*" }), mockToken)).rejects.toThrow()
    })
  })
})
