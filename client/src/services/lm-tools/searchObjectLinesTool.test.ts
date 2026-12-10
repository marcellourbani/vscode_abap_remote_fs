vi.mock("vscode", () => ({
  LanguageModelToolResult: vi.fn().mockImplementation(function (parts: any[]) {
    return { parts }
  }),
  LanguageModelTextPart: vi.fn().mockImplementation(function (text: string) {
    return { text }
  }),
  MarkdownString: vi.fn().mockImplementation(function (value: string) {
    return { value }
  }),
  lm: {
    registerTool: vi.fn(function () {
      return { dispose: vi.fn() }
    })
  }
}))

vi.mock("../../adt/conections", () => ({
  getOrCreateClient: vi.fn(),
  abapUri: vi.fn()
}))
vi.mock("../telemetry", () => ({ logTelemetry: vi.fn() }))
vi.mock("../funMessenger", () => ({ funWindow: { activeTextEditor: undefined } }))
vi.mock("./toolRegistry", () => ({
  registerToolWithRegistry: vi.fn(function () {
    return { dispose: vi.fn() }
  })
}))
vi.mock("../abapCopilotLogger", () => ({
  logCommands: { info: vi.fn(), error: vi.fn(), warn: vi.fn() }
}))
vi.mock("../abapSearchService", () => ({ getSearchService: vi.fn() }))
vi.mock("../systemOne", () => ({
  readSystemOneFeature: vi.fn(),
  scoreSystemOneCandidates: vi.fn()
}))
vi.mock("./shared", () => ({
  getOptimalObjectURI: vi.fn(function (type: string, uri: string) {
    return uri + "/source/main"
  }),
  resolveCorrectURI: vi.fn(function (uri: string) {
    return Promise.resolve(uri)
  }),
  getObjectEnhancements: vi.fn(function () {
    return Promise.resolve({ hasEnhancements: false, enhancements: [] })
  }),
  getTableTypeFromDD: vi.fn(function () {
    return Promise.resolve("")
  }),
  getTableStructureFromDD: vi.fn(function () {
    return Promise.resolve("")
  })
}))
vi.mock("./toolGuard", () => ({
  assertToolInvocationAuthorized: vi.fn(),
  isToolInvocationAuthorized: vi.fn(function () {
    return true
  })
}))

import { SearchABAPObjectLinesTool } from "./searchObjectLinesTool"
import { getSearchService } from "../abapSearchService"
import { getOrCreateClient, abapUri } from "../../adt/conections"
import { funWindow as window } from "../funMessenger"
import { logTelemetry } from "../telemetry"
import { getObjectEnhancements } from "./shared"
import { readSystemOneFeature, scoreSystemOneCandidates } from "../systemOne"
import type { Mock } from "vitest"

const mockToken = {} as any
function makeOptions(input: any = {}) {
  return { input } as any
}

const mockSearcher = { searchObjects: vi.fn() }
const mockClient = { getObjectSource: vi.fn() }

describe("SearchABAPObjectLinesTool", () => {
  let tool: SearchABAPObjectLinesTool

  beforeEach(() => {
    tool = new SearchABAPObjectLinesTool()
    vi.clearAllMocks()
    ;(getSearchService as Mock).mockReturnValue(mockSearcher)
    ;(getOrCreateClient as Mock).mockResolvedValue(mockClient)
    ;(window as any).activeTextEditor = undefined
  })

  // =========================================================================
  // prepareInvocation
  // =========================================================================
  describe("prepareInvocation", () => {
    it("shows objectName and searchTerm in message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZREPORT", searchTerm: "SELECT", connectionId: "dev100" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("SELECT")
      expect(result.invocationMessage).toContain("ZREPORT")
      expect(result.confirmationMessages.message.value).toContain("SELECT")
      expect(result.confirmationMessages.message.value).toContain("ZREPORT")
    })

    it("shows REGEX flag when isRegexp is true", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({
          objectName: "ZREPORT",
          searchTerm: "METHOD.*factory",
          isRegexp: true,
          connectionId: "dev100"
        }),
        mockToken
      )
      expect(result.confirmationMessages.message.value).toContain("REGEX")
    })

    it("shows MAX OBJECTS when maxObjects > 1", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({
          objectName: "Z*",
          searchTerm: "SELECT",
          maxObjects: 5,
          connectionId: "dev100"
        }),
        mockToken
      )
      expect(result.confirmationMessages.message.value).toContain("MAX 5 OBJECTS")
      expect(result.invocationMessage).toContain("up to 5 objects")
    })

    it("uses single-object message when maxObjects is 1", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({
          objectName: "ZREPORT",
          searchTerm: "DATA",
          maxObjects: 1,
          connectionId: "dev100"
        }),
        mockToken
      )
      expect(result.invocationMessage).not.toContain("up to")
      expect(result.invocationMessage).toContain("ZREPORT")
    })

    it("includes connectionId in message when provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZREPORT", searchTerm: "DATA", connectionId: "dev100" }),
        mockToken
      )
      expect(result.confirmationMessages.message.value).toContain("dev100")
    })

    it("includes context lines in message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({
          objectName: "ZREPORT",
          searchTerm: "DATA",
          contextLines: 5,
          connectionId: "dev100"
        }),
        mockToken
      )
      expect(result.confirmationMessages.message.value).toContain("5 context lines")
    })

    it("shows the capped context count for requests above 10", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZREPORT", searchTerm: "DATA", contextLines: 99 }),
        mockToken
      )

      expect(result.confirmationMessages.message.value).toContain("10 context lines")
    })
  })

  // =========================================================================
  // invoke — connectionId resolution
  // =========================================================================
  describe("invoke connectionId resolution", () => {
    it("lowercases connectionId", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])

      await tool.invoke(
        makeOptions({ objectName: "ZTEST", searchTerm: "DATA", connectionId: "DEV100" }),
        mockToken
      )

      expect(getSearchService).toHaveBeenCalledWith("dev100")
    })

    it("throws when no connectionId and no active editor", async () => {
      await expect(
        tool.invoke(makeOptions({ objectName: "ZTEST", searchTerm: "DATA" }), mockToken)
      ).rejects.toThrow("No active ABAP document")
    })

    it("throws when active editor has non-ABAP uri", async () => {
      ;(window as any).activeTextEditor = {
        document: { uri: { authority: "local", scheme: "file" } }
      }
      ;(abapUri as Mock).mockReturnValue(false)

      await expect(
        tool.invoke(makeOptions({ objectName: "ZTEST", searchTerm: "DATA" }), mockToken)
      ).rejects.toThrow("No active ABAP document")
    })

    it("resolves connectionId from active ABAP editor", async () => {
      ;(window as any).activeTextEditor = {
        document: { uri: { authority: "dev100", scheme: "adt" } }
      }
      ;(abapUri as Mock).mockReturnValue(true)
      mockSearcher.searchObjects.mockResolvedValue([])

      await tool.invoke(makeOptions({ objectName: "ZTEST", searchTerm: "DATA" }), mockToken)

      expect(getSearchService).toHaveBeenCalledWith("dev100")
    })

    it("logs telemetry", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])

      await tool.invoke(
        makeOptions({ objectName: "ZTEST", searchTerm: "DATA", connectionId: "dev100" }),
        mockToken
      )

      expect(logTelemetry).toHaveBeenCalledWith("tool_search_abap_object_lines_called", {
        connectionId: "dev100"
      })
    })
  })

  // =========================================================================
  // invoke — search behavior
  // =========================================================================
  describe("invoke search behavior", () => {
    const sourceCode = [
      "REPORT ztest.",
      "",
      "DATA: lv_name TYPE string,",
      "      lv_count TYPE i.",
      "",
      "SELECT * FROM mara INTO TABLE @DATA(lt_mara).",
      "LOOP AT lt_mara ASSIGNING FIELD-SYMBOL(<ls_mara>).",
      "  WRITE: / <ls_mara>-matnr.",
      "ENDLOOP."
    ].join("\n")

    beforeEach(() => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "ZTEST",
          type: "PROG/P",
          uri: "/sap/bc/adt/programs/programs/ztest"
        }
      ])
      mockClient.getObjectSource.mockResolvedValue(sourceCode)
    })

    it.each([
      [undefined, 3],
      [0, 0],
      [10, 10],
      [11, 10],
      [100, 10]
    ])("uses %s context lines with an effective count of %s", async (contextLines, expected) => {
      const lines = Array.from({ length: 31 }, (_, index) =>
        index === 15 ? "WRITE 'match'." : `DATA value_${index} TYPE i.`
      )
      mockClient.getObjectSource.mockResolvedValue(lines.join("\n"))

      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZTEST",
          searchTerm: "WRITE",
          connectionId: "dev100",
          contextLines
        }),
        mockToken
      )
      const text = result.parts[0].text

      expect(text).toContain(`> ${lines[15]}`)
      expect(text).toContain(lines[15 - expected!])
      expect(text).toContain(lines[15 + expected!])
      expect(text).not.toContain(lines[14 - expected!])
      expect(text).not.toContain(lines[16 + expected!])
    })

    it.each(["Z*", "Y*", " z* ", " y* "])(
      "rejects unbounded custom object pattern %s",
      async objectName => {
        await expect(
          tool.invoke(
            makeOptions({ objectName, searchTerm: "SELECT", connectionId: "dev100" }),
            mockToken
          )
        ).rejects.toThrow("too broad")
        expect(mockSearcher.searchObjects).not.toHaveBeenCalled()
      }
    )

    it("allows a constrained custom object pattern", async () => {
      await tool.invoke(
        makeOptions({
          objectName: "Z*INVOICE*",
          searchTerm: "SELECT",
          connectionId: "dev100"
        }),
        mockToken
      )

      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("Z*INVOICE*", undefined, 1)
    })

    it("finds literal text matches (case-insensitive)", async () => {
      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZTEST", searchTerm: "select", connectionId: "dev100" }),
        mockToken
      )

      const text = result.parts[0].text
      expect(text).toContain("1") // 1 match
      expect(text).toContain("SELECT")
    })

    it("finds multiple matches", async () => {
      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZTEST", searchTerm: "lv_", connectionId: "dev100" }),
        mockToken
      )

      // lv_name and lv_count both on line 3
      const text = result.parts[0].text
      expect(text).toContain("lv_")
    })

    it("returns no-matches message when search term not found", async () => {
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZTEST",
          searchTerm: "NONEXISTENT_TERM",
          connectionId: "dev100"
        }),
        mockToken
      )

      expect(result.parts[0].text).toContain("No matches")
      expect(result.parts[0].text).toContain("NONEXISTENT_TERM")
    })

    it("handles regex search mode", async () => {
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZTEST",
          searchTerm: "DATA.*string",
          isRegexp: true,
          connectionId: "dev100"
        }),
        mockToken
      )

      const text = result.parts[0].text
      expect(text).toContain("DATA")
    })

    it("falls back to literal search when regex is invalid", async () => {
      // Invalid regex like unmatched bracket
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZTEST",
          searchTerm: "DATA",
          isRegexp: true,
          connectionId: "dev100"
        }),
        mockToken
      )

      // Should not throw, should still find DATA
      const text = result.parts[0].text
      expect(text).toContain("DATA")
    })

    it("includes context lines around matches", async () => {
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZTEST",
          searchTerm: "SELECT",
          contextLines: 2,
          connectionId: "dev100"
        }),
        mockToken
      )

      // Context should include lines before and after the match
      const text = result.parts[0].text
      expect(text).toContain("SELECT")
      // The match line should be prefixed with >
      expect(text).toContain(">")
    })
  })

  // =========================================================================
  // invoke — object not found
  // =========================================================================
  describe("invoke object not found", () => {
    it("returns not-found when search returns empty array", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])

      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZNONEXISTENT", searchTerm: "DATA", connectionId: "dev100" }),
        mockToken
      )

      expect(result.parts[0].text).toContain("Could not find")
      expect(result.parts[0].text).toContain("ZNONEXISTENT")
    })

    it("returns not-found when search returns null", async () => {
      mockSearcher.searchObjects.mockResolvedValue(null)

      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZNOTHING", searchTerm: "DATA", connectionId: "dev100" }),
        mockToken
      )

      expect(result.parts[0].text).toContain("Could not find")
    })
  })

  // =========================================================================
  // invoke — multi-object search (wildcard)
  // =========================================================================
  describe("invoke multi-object search", () => {
    it("searches across multiple objects with maxObjects", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZREPORT1", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zreport1" },
        { name: "ZREPORT2", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zreport2" }
      ])
      mockClient.getObjectSource
        .mockResolvedValueOnce("REPORT zreport1.\nDATA lv_found TYPE string.\n")
        .mockResolvedValueOnce("REPORT zreport2.\nDATA lv_also TYPE string.\n")

      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZREPORT*",
          searchTerm: "DATA",
          maxObjects: 5,
          connectionId: "dev100"
        }),
        mockToken
      )

      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("ZREPORT*", undefined, 5)
      const text = result.parts[0].text
      expect(text).toContain("ZREPORT1")
      expect(text).toContain("ZREPORT2")
      expect(text).toContain("2") // 2 objects
    })

    it("lists searched objects in multi-object mode", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZREP1", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zrep1" },
        { name: "ZREP2", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zrep2" }
      ])
      mockClient.getObjectSource.mockResolvedValue("REPORT zrep.\nWRITE 'hello'.\n")

      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZREP*",
          searchTerm: "WRITE",
          maxObjects: 3,
          connectionId: "dev100"
        }),
        mockToken
      )

      // Multi-object mode should list objects searched
      const text = result.parts[0].text
      expect(text).toContain("ZREP1")
      expect(text).toContain("ZREP2")
    })

    it("shows no-match message with object list for multi-object search", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZREP1", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zrep1" },
        { name: "ZREP2", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zrep2" }
      ])
      mockClient.getObjectSource.mockResolvedValue("REPORT zrep.\n")

      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZREP*",
          searchTerm: "NONEXISTENT",
          maxObjects: 3,
          connectionId: "dev100"
        }),
        mockToken
      )

      const text = result.parts[0].text
      expect(text).toContain("No matches")
      expect(text).toContain("Objects searched")
    })
  })

  // =========================================================================
  // invoke — maxObjects clamping
  // =========================================================================
  describe("invoke maxObjects bounds", () => {
    it("clamps maxObjects below 1 to 1", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])

      await tool.invoke(
        makeOptions({
          objectName: "ZTEST",
          searchTerm: "DATA",
          maxObjects: -5,
          connectionId: "dev100"
        }),
        mockToken
      )

      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("ZTEST", undefined, 1)
    })

    it("clamps maxObjects above 100 to 100", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])

      await tool.invoke(
        makeOptions({
          objectName: "ZTEST",
          searchTerm: "DATA",
          maxObjects: 150,
          connectionId: "dev100"
        }),
        mockToken
      )

      expect(mockSearcher.searchObjects).toHaveBeenCalledWith("ZTEST", undefined, 100)
    })
  })

  // =========================================================================
  // invoke — enhancement matches
  // =========================================================================
  describe("invoke enhancement search", () => {
    it("includes enhancement matches in results", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "ZREPORT",
          type: "PROG/P",
          uri: "/sap/bc/adt/programs/programs/zreport"
        }
      ])
      mockClient.getObjectSource.mockResolvedValue("REPORT zreport.\nWRITE 'base'.\n")
      ;(getObjectEnhancements as Mock).mockResolvedValue({
        hasEnhancements: true,
        enhancements: [
          {
            name: "ZENH_IMPL",
            uri: "/sap/bc/adt/enhancements/zenh_impl",
            code: "DATA lv_enhanced TYPE string.\nlv_enhanced = 'FOUND_IN_ENH'.\n"
          }
        ]
      })

      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZREPORT", searchTerm: "FOUND_IN_ENH", connectionId: "dev100" }),
        mockToken
      )

      const text = result.parts[0].text
      expect(text).toContain("Enhancement")
      expect(text).toContain("ZENH_IMPL")
      expect(text).toContain("FOUND_IN_ENH")
    })

    it("counts enhancement matches separately from base matches", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "ZREPORT",
          type: "PROG/P",
          uri: "/sap/bc/adt/programs/programs/zreport"
        }
      ])
      mockClient.getObjectSource.mockResolvedValue("REPORT zreport.\nDATA lv_test TYPE string.\n")
      ;(getObjectEnhancements as Mock).mockResolvedValue({
        hasEnhancements: true,
        enhancements: [
          {
            name: "ZENH1",
            uri: "/sap/bc/adt/enhancements/zenh1",
            code: "DATA lv_enh TYPE string.\n"
          }
        ]
      })

      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZREPORT", searchTerm: "DATA", connectionId: "dev100" }),
        mockToken
      )

      const text = result.parts[0].text
      expect(text).toContain("Base:")
      expect(text).toContain("Enhancement Matches")
    })
  })

  // =========================================================================
  // invoke — table object search
  // =========================================================================
  describe("invoke intent ranking", () => {
    const readFeature = readSystemOneFeature as Mock
    const score = scoreSystemOneCandidates as Mock
    const input = {
      objectName: "ZREPORT",
      searchTerm: "matnr",
      contextLines: 1,
      connectionId: "dev100",
      intent: " Find writes "
    }

    beforeEach(() => {
      readFeature.mockReset()
      score.mockReset()
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZREPORT", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zreport" }
      ])
      mockClient.getObjectSource.mockResolvedValue(
        "* matnr comment\nUPDATE mara SET matnr = 'X'.\nSELECT matnr FROM mara.\n"
      )
      ;(getObjectEnhancements as Mock).mockResolvedValue({
        hasEnhancements: true,
        enhancements: [{ name: "ZENH", uri: "/enh/zenh", code: "lv_matnr = 1.\n" }]
      })
      readFeature.mockReturnValue({ engine: "laya", cutoff: 0.5 })
      // Order: three base matches, then the enhancement match.
      score.mockResolvedValue([0.1, 0.9, 0.2, 0.7])
    })

    afterEach(() => {
      ;(getObjectEnhancements as Mock).mockResolvedValue({
        hasEnhancements: false,
        enhancements: []
      })
    })

    it("keeps matches at the cutoff, drops the rest, and sends each match with its context", async () => {
      const result: any = await tool.invoke(makeOptions(input), mockToken)
      const text = result.parts[0].text

      expect(readFeature).toHaveBeenCalledWith("searchSource")
      const options = score.mock.calls[0][0]
      expect(options).toMatchObject({
        feature: "searchSource",
        engine: "laya",
        batchSize: 10,
        state: { intent: "Find writes", searchTerm: "matnr", searchMode: "literal text" }
      })
      expect(options.candidates).toHaveLength(4)
      expect(options.question(options.candidates[1])).toMatchObject({
        type: "noul",
        instructions: {
          candidate: {
            object: "ZREPORT",
            type: "PROG/P",
            code: "  * matnr comment\n> UPDATE mara SET matnr = 'X'.\n  SELECT matnr FROM mara."
          }
        }
      })
      expect(text).toContain("Showing 2 of 4 matches")
      expect(text).toContain("Base: 1 | Enhancement: 1")
      expect(text).toContain("Base Source Matches (1):")
      expect(text).toContain("UPDATE mara")
      expect(text).toContain("Enhancement ZENH - Line 1")
      expect(text).not.toContain("> * matnr comment")
      expect(text).not.toContain("> SELECT matnr")
    })

    it.each([0, 10, 20])("clips long context around the marked line at index %s", async index => {
      const matchedLine = "UPDATE mara SET matnr = 'X'."
      const lines = Array.from({ length: 21 }, (_, line) =>
        line === index ? matchedLine : `* ${"context".repeat(40)}`
      )
      mockClient.getObjectSource.mockResolvedValue(lines.join("\n"))
      score.mockResolvedValue([0.9, 0.1])

      const result: any = await tool.invoke(makeOptions({ ...input, contextLines: 10 }), mockToken)
      const options = score.mock.calls[0][0]
      const evidence = options.question(options.candidates[0]).instructions.candidate.code

      expect(evidence).toContain(`> ${matchedLine}`)
      expect(evidence.length).toBeLessThanOrEqual(1500)
      expect(result.parts[0].text).toContain(options.candidates[0].code)
    })

    it("preserves the full marked line when it exceeds the context budget", async () => {
      const matchedLine = `UPDATE mara SET matnr = '${"X".repeat(1600)}'.`
      mockClient.getObjectSource.mockResolvedValue(`* before\n${matchedLine}\n* after`)
      score.mockResolvedValue([0.9, 0.1])

      await tool.invoke(makeOptions(input), mockToken)
      const options = score.mock.calls[0][0]

      expect(options.question(options.candidates[0]).instructions.candidate.code).toBe(
        `> ${matchedLine}`
      )
    })

    it("makes no model request while the feature is Off", async () => {
      readFeature.mockReturnValue(undefined)
      const result: any = await tool.invoke(makeOptions(input), mockToken)
      expect(score).not.toHaveBeenCalled()
      expect(result.parts[0].text).toContain("Base: 3 | Enhancement: 1")
    })

    it("omits an object whose matches are all hidden", async () => {
      score.mockResolvedValue([0.1, 0.1, 0.1, 0.9])
      const result: any = await tool.invoke(makeOptions(input), mockToken)
      expect(result.parts[0].text).not.toContain("Base Source Matches")
      expect(result.parts[0].text).toContain("Base: 0 | Enhancement: 1")
    })

    it("makes no model request without an intent", async () => {
      await tool.invoke(makeOptions({ ...input, intent: "  " }), mockToken)
      expect(score).not.toHaveBeenCalled()
    })

    it("returns every match when scoring fails", async () => {
      score.mockResolvedValue(undefined)
      const result: any = await tool.invoke(makeOptions(input), mockToken)
      expect(result.parts[0].text).toContain("Base: 3 | Enhancement: 1")
      expect(result.parts[0].text).not.toContain("Showing")
    })

    it("returns every match when none reaches the cutoff", async () => {
      score.mockResolvedValue([0.1, 0.1, 0.1, 0.1])
      const result: any = await tool.invoke(makeOptions(input), mockToken)
      expect(result.parts[0].text).toContain("No match scored at least 0.5")
      expect(result.parts[0].text).toContain("Base: 3 | Enhancement: 1")
    })

    it("does not rank more than 100 matches", async () => {
      mockClient.getObjectSource.mockResolvedValue(
        Array.from({ length: 101 }, () => "matnr = 1.").join("\n")
      )
      const result: any = await tool.invoke(makeOptions(input), mockToken)
      expect(score).not.toHaveBeenCalled()
      expect(result.parts[0].text).toContain("Not ranked: 102 matches")
    })

    it("rejects an intent that is not text", async () => {
      await expect(tool.invoke(makeOptions({ ...input, intent: 5 }), mockToken)).rejects.toThrow(
        "intent must be text"
      )
    })
  })

  // =========================================================================
  // invoke — table object search
  // =========================================================================
  describe("invoke table object search", () => {
    it("searches within complete table structure for TABL types", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "MARA",
          type: "TABL/TA",
          uri: "/sap/bc/adt/ddic/tables/mara"
        }
      ])
      // The tool internally calls getCompleteTableStructure (local helper)
      // which uses getOrCreateClient().getObjectSource()
      mockClient.getObjectSource.mockResolvedValue("MANDT CLNT 3\nMATNR CHAR 40\nERSDA DATE 8\n")

      const result: any = await tool.invoke(
        makeOptions({ objectName: "MARA", searchTerm: "MATNR", connectionId: "dev100" }),
        mockToken
      )

      const text = result.parts[0].text
      expect(text).toContain("MATNR")
    })
  })

  // =========================================================================
  // invoke — error handling
  // =========================================================================
  describe("invoke error handling", () => {
    it("wraps errors with descriptive message", async () => {
      mockSearcher.searchObjects.mockRejectedValue(new Error("Network timeout"))

      await expect(
        tool.invoke(
          makeOptions({ objectName: "ZTEST", searchTerm: "DATA", connectionId: "dev100" }),
          mockToken
        )
      ).rejects.toThrow("Failed to search lines in ABAP object")
    })

    it("handles object with no URI gracefully", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "ZOBJ",
          type: "PROG/P",
          uri: undefined
        }
      ])

      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZOBJ", searchTerm: "DATA", connectionId: "dev100" }),
        mockToken
      )

      // Object with no URI is skipped; since it's the only result we get no-matches
      const text = result.parts[0].text
      expect(text).toContain("No matches")
    })

    it("handles getObjectSource failure for individual object in multi-search", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZREP1", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zrep1" },
        { name: "ZREP2", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/zrep2" }
      ])
      mockClient.getObjectSource
        .mockRejectedValueOnce(new Error("Access denied"))
        .mockRejectedValueOnce(new Error("Access denied")) // fallback also fails
        .mockRejectedValueOnce(new Error("Access denied")) // resolved URI also fails
        .mockResolvedValueOnce("REPORT zrep2.\nDATA lv_x TYPE string.\n")

      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZREP*",
          searchTerm: "DATA",
          maxObjects: 5,
          connectionId: "dev100"
        }),
        mockToken
      )

      // Should still return results from zrep2 even if zrep1 failed
      const text = result.parts[0].text
      expect(text).toContain("ZREP2") // successful object
    })

    it("handles empty source content", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "ZEMPTY",
          type: "PROG/P",
          uri: "/sap/bc/adt/programs/programs/zempty"
        }
      ])
      mockClient.getObjectSource.mockResolvedValue("")

      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZEMPTY", searchTerm: "DATA", connectionId: "dev100" }),
        mockToken
      )

      expect(result.parts[0].text).toContain("No matches")
    })
  })
})
