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

vi.mock("../../adt/conections", () => ({
  getOrCreateClient: vi.fn(),
  getOrCreateRoot: vi.fn()
}))
vi.mock("../telemetry", () => ({ logTelemetry: vi.fn() }))
vi.mock("../systemOne", () => ({
  readSystemOneFeature: vi.fn(),
  scoreSystemOneCandidates: vi.fn()
}))
vi.mock("./toolRegistry", () => ({
  registerToolWithRegistry: vi.fn(function () {
    return { dispose: vi.fn() }
  })
}))
vi.mock("../abapSearchService", () => ({ getSearchService: vi.fn() }))
vi.mock("./shared", () => ({
  getOptimalObjectURI: vi.fn(function (type: string, uri: string) {
    return uri + "/source/main"
  })
}))
vi.mock("./toolGuard", () => ({
  assertToolInvocationAuthorized: vi.fn(),
  isToolInvocationAuthorized: vi.fn(function () {
    return true
  })
}))

import { ABAPWhereUsedTool } from "./whereUsedTool"
import { getSearchService } from "../abapSearchService"
import { getOrCreateClient } from "../../adt/conections"
import { logTelemetry } from "../telemetry"
import { normalizeUsageReferences } from "../whereUsedReferences"
import { readSystemOneFeature, scoreSystemOneCandidates } from "../systemOne"
import type { Mock } from "vitest"

const mockToken = {} as any

function makeOptions(input: any = {}) {
  return { input } as any
}

const mockSearcher = { searchObjects: vi.fn() }
const mockUsageReferences = vi.fn()
const mockUsageReferenceSnippets = vi.fn()
const mockGetObjectSource = vi.fn()
const mockClient = {
  getObjectSource: mockGetObjectSource,
  statelessClone: {
    usageReferences: mockUsageReferences,
    usageReferenceSnippets: mockUsageReferenceSnippets
  }
}

/** Helper to build a valid reference object that passes the goodRefs filter */
function makeRef(
  fullName: string,
  opts: {
    type?: string
    name?: string
    pkg?: string
    desc?: string
    uri?: string
  } = {}
) {
  return {
    objectIdentifier: `ABAPFullName;${fullName}`,
    "adtcore:type": opts.type || "PROG/P",
    "adtcore:name": opts.name || fullName,
    "adtcore:packageName": opts.pkg || "$TMP",
    "adtcore:description": opts.desc || "",
    uri: opts.uri || `/sap/bc/adt/programs/${fullName.toLowerCase()}`
  }
}

describe("where-used reference normalization", () => {
  it.each([true, "true"])("accepts metadata-only results with isResult %s", isResult => {
    const reference = {
      objectIdentifier: "",
      isResult,
      uri: "/sap/bc/adt/ddic/dataelements/z_element",
      parentUri: "/sap/bc/adt/vit/wb/object_type/devck/object_name/Z_PACKAGE",
      "adtcore:name": "Z_ELEMENT",
      "adtcore:type": "DTEL/DE"
    }
    expect(normalizeUsageReferences([reference])).toEqual([{ ...reference, fullName: "Z_ELEMENT" }])
  })
  it.each([false, "false"])(
    "rejects hierarchy entries with isResult %s even with source identifiers",
    isResult => {
      expect(normalizeUsageReferences([{ ...makeRef("ZPACKAGE"), isResult }])).toEqual([])
    }
  )
  it.each([false, "false"])("keeps direct usages marked isResult %s", isResult => {
    const reference = {
      ...makeRef("ZMIMCL_RETAIL_COUNT_STOCK_DATA"),
      isResult,
      parentUri: "/sap/bc/adt/oo/classes/zmimcl_retail_count_stock_data",
      usageInformation: "gradeDirect,includeProductive"
    }
    expect(normalizeUsageReferences([reference])).toEqual([
      { ...reference, fullName: "ZMIMCL_RETAIL_COUNT_STOCK_DATA" }
    ])
  })
  it("keeps legacy source identifiers without requiring isResult or metadata", () => {
    expect(
      normalizeUsageReferences([{ objectIdentifier: "ABAPFullName;ZREPORT;ZINCLUDE" }])
    ).toEqual([{ objectIdentifier: "ABAPFullName;ZREPORT;ZINCLUDE", fullName: "ZREPORT" }])
  })
  it("rejects incomplete or unconfirmed metadata results", () => {
    const reference = {
      objectIdentifier: "",
      isResult: true,
      uri: "/dataelements/z_element",
      "adtcore:name": "Z_ELEMENT",
      "adtcore:type": "DTEL/DE"
    }
    expect(
      normalizeUsageReferences([
        {},
        { ...reference, isResult: undefined },
        { ...reference, uri: "" },
        { ...reference, "adtcore:name": "" },
        { ...reference, "adtcore:type": "" },
        { objectIdentifier: "OtherIdentifier;ZREPORT" }
      ])
    ).toEqual([])
  })
})

describe("ABAPWhereUsedTool", () => {
  let tool: ABAPWhereUsedTool

  beforeEach(() => {
    tool = new ABAPWhereUsedTool()
    vi.clearAllMocks()
    ;(getSearchService as Mock).mockReturnValue(mockSearcher)
    ;(getOrCreateClient as Mock).mockResolvedValue(mockClient)
    mockGetObjectSource.mockResolvedValue("REPORT ztest.\nWRITE 'hello'.\n")
    mockUsageReferences.mockResolvedValue([])
    mockUsageReferenceSnippets.mockResolvedValue([])
  })

  describe("prepareInvocation", () => {
    it("returns invocation message with object name", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZCLASS", connectionId: "dev100" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("ZCLASS")
    })

    it("includes objectType in target when provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZCLASS", objectType: "CLAS/OC", connectionId: "dev100" }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("CLAS/OC")
    })

    it("includes searchTerm in target when provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZCLASS", searchTerm: "MY_METHOD", connectionId: "dev100" }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("MY_METHOD")
    })

    it("includes line info when provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZCLASS", line: 42, connectionId: "dev100" }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("42")
    })

    it("shows filter info when filter provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({
          objectName: "ZCLASS",
          connectionId: "dev100",
          filter: { objectNamePattern: "Z*", excludeSystemObjects: true }
        }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("Z*")
      expect((result.confirmationMessages as any).message.text).toContain("exclude SAP standard")
    })

    it("shows startIndex when provided", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({
          objectName: "ZCLASS",
          connectionId: "dev100",
          startIndex: 500
        }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("500")
    })

    it("shows default maxResults of 50", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZCLASS", connectionId: "dev100" }),
        mockToken
      )
      expect((result.confirmationMessages as any).message.text).toContain("50")
    })

    it("shows objectType filter in filter info", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({
          objectName: "ZCLASS",
          connectionId: "dev100",
          filter: { objectTypes: ["PROG/P", "CLAS/OC"] }
        }),
        mockToken
      )
      const text = (result.confirmationMessages as any).message.text
      expect(text).toContain("PROG/P")
      expect(text).toContain("CLAS/OC")
    })
  })

  describe("invoke", () => {
    it("accepts metadata-only results but excludes package hierarchy nodes", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZDOMAIN", type: "DOMA/DD", uri: "/sap/bc/adt/ddic/domains/zdomain" }
      ])
      mockUsageReferences.mockResolvedValue([
        {
          objectIdentifier: "",
          isResult: "true",
          uri: "/sap/bc/adt/ddic/dataelements/z_element",
          "adtcore:name": "Z_ELEMENT",
          "adtcore:type": "DTEL/DE"
        },
        {
          objectIdentifier: "",
          isResult: "false",
          uri: "/packages/zpackage",
          "adtcore:name": "ZPACKAGE",
          "adtcore:type": "DEVC/K"
        }
      ])
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZDOMAIN",
          connectionId: "example",
          includeSnippets: true,
          filter: { objectNamePattern: "Z_*", objectTypes: ["DTEL/DE"], excludeSystemObjects: true }
        }),
        mockToken
      )
      expect(result.parts[0].text).toContain("Z_ELEMENT (1 reference)")
      expect(result.parts[0].text).toContain("DTEL/DE")
      expect(result.parts[0].text).toContain("Total references found: 1")
      expect(result.parts[0].text).not.toContain("ZPACKAGE")
      expect(mockUsageReferenceSnippets).not.toHaveBeenCalled()
    })
    it("requests snippets only for source references in mixed results", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZDOMAIN", type: "DOMA/DD", uri: "/sap/bc/adt/ddic/domains/zdomain" }
      ])
      mockUsageReferences.mockResolvedValue([
        makeRef("ZSOURCE"),
        {
          objectIdentifier: "",
          isResult: true,
          uri: "/sap/bc/adt/ddic/structures/zagr_app/source/main#start=2,2;end=2,21",
          parentUri: "/sap/bc/adt/ddic/structures/zagr_app",
          "adtcore:name": "ZZARTICLE_SCAN_FLAG",
          "adtcore:type": "TABL/DSF"
        }
      ])
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZDOMAIN",
          connectionId: "example",
          includeSnippets: true
        }),
        mockToken
      )
      expect(result.parts[0].text).toContain("Results: 2 of 2 references")
      expect(result.parts[0].text).toContain("ZAGR_APP (1 reference)")
      expect(result.parts[0].text).toContain("Usage Snippet: ZAGR_APP")
      expect(result.parts[0].text).toContain("WRITE 'hello'.")
      expect(mockGetObjectSource).toHaveBeenCalledWith(
        "/sap/bc/adt/ddic/structures/zagr_app/source/main"
      )
      expect(mockUsageReferenceSnippets).toHaveBeenCalledWith([
        expect.objectContaining({ objectIdentifier: "ABAPFullName;ZSOURCE" })
      ])
    })
    it("maps function-module object types to the search service type", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "Z_RETAIL_CS_GET_CA_SUBZONE",
          type: "FUGR/FF",
          uri: "/sap/bc/adt/functions/groups/zfim_retail_st_count_stock/fmodules/z_retail_cs_get_ca_subzone"
        }
      ])
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "Z_RETAIL_CS_GET_CA_SUBZONE",
          objectType: "FUGR/FF",
          connectionId: "example"
        }),
        mockToken
      )
      expect(mockSearcher.searchObjects).toHaveBeenCalledWith(
        "Z_RETAIL_CS_GET_CA_SUBZONE",
        ["FUNC"],
        1
      )
      expect(result.parts[0].text).toContain("No references found")
    })
    it("excludes a metadata-only reference to the queried object itself", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        {
          name: "ZIMS_TEST_SCAN_PROMOTION",
          type: "TABL/DS",
          uri: "/sap/bc/adt/ddic/structures/zims_test_scan_promotion"
        }
      ])
      mockUsageReferences.mockResolvedValue([
        {
          objectIdentifier: "",
          isResult: true,
          uri: "/sap/bc/adt/ddic/structures/zims_test_scan_promotion",
          "adtcore:name": "ZIMS_TEST_SCAN_PROMOTION",
          "adtcore:type": "TABL/DS"
        }
      ])
      const result: any = await tool.invoke(
        makeOptions({
          objectName: "ZIMS_TEST_SCAN_PROMOTION",
          objectType: "TABL/DS",
          connectionId: "example"
        }),
        mockToken
      )
      expect(result.parts[0].text).toContain("No references found")
    })
    it("logs telemetry with connectionId", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      await tool
        .invoke(makeOptions({ objectName: "ZCLASS", connectionId: "dev100" }), mockToken)
        .catch(() => {})
      expect(logTelemetry).toHaveBeenCalledWith("tool_find_where_used_called", {
        connectionId: "dev100"
      })
    })

    it("normalizes connectionId to lowercase", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      await tool
        .invoke(makeOptions({ objectName: "ZCLASS", connectionId: "DEV100" }), mockToken)
        .catch(() => {})
      expect(getSearchService).toHaveBeenCalledWith("dev100")
    })

    it("returns no-results message when object not found in search", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      const result: any = await tool.invoke(
        makeOptions({ objectName: "MISSING", connectionId: "dev100" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("MISSING")
    })

    it("wraps errors from client calls", async () => {
      ;(getOrCreateClient as Mock).mockImplementation(function () {
        throw new Error("where-used service down")
      })
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZCLASS", type: "CLAS/OC", uri: "/sap/bc/adt/oo/classes/zclass" }
      ])
      await expect(
        tool.invoke(makeOptions({ objectName: "ZCLASS", connectionId: "dev100" }), mockToken)
      ).rejects.toThrow()
    })

    it("returns message when object has no URI", async () => {
      mockSearcher.searchObjects.mockResolvedValue([
        { name: "ZCLASS", type: "CLAS/OC", uri: undefined }
      ])
      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZCLASS", connectionId: "dev100" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("Could not get URI")
    })

    it("includes objectType in not-found message when specified", async () => {
      mockSearcher.searchObjects.mockResolvedValue([])
      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZCLASS", objectType: "CLAS/OC", connectionId: "dev100" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("CLAS/OC")
    })

    describe("searchTerm position logic", () => {
      const searchObj = {
        name: "ZTEST",
        type: "PROG/P",
        uri: "/sap/bc/adt/programs/programs/ztest"
      }

      it("finds searchTerm in source and uses its position for where-used", async () => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
        mockGetObjectSource.mockResolvedValue(
          "REPORT ztest.\nDATA lv_val TYPE string.\nCALL METHOD my_method.\n"
        )
        mockUsageReferences.mockResolvedValue([makeRef("ZCALLER")])

        await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", searchTerm: "my_method" }),
          mockToken
        )

        // Should search at line 3 (1-based) where "my_method" appears
        expect(mockUsageReferences).toHaveBeenCalledWith(
          expect.any(String),
          3, // line 3
          expect.any(Number)
        )
      })

      it("returns error when searchTerm not found in source", async () => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
        mockGetObjectSource.mockResolvedValue("REPORT ztest.\nWRITE 'hello'.\n")

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", searchTerm: "NONEXISTENT" }),
          mockToken
        )
        expect(result.parts[0].text).toContain("NONEXISTENT")
        expect(result.parts[0].text).toContain("not found")
      })

      it("uses case-insensitive search for searchTerm", async () => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
        mockGetObjectSource.mockResolvedValue("REPORT ztest.\nCALL METHOD MY_METHOD.\n")
        mockUsageReferences.mockResolvedValue([makeRef("ZCALLER")])

        await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", searchTerm: "my_method" }),
          mockToken
        )

        // Should still find it despite case difference
        expect(mockUsageReferences).toHaveBeenCalledWith(expect.any(String), 2, expect.any(Number))
      })

      it("defaults to line 1 when no searchTerm, no line, and no declaration found", async () => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
        mockGetObjectSource.mockResolvedValue("DATA lv_val TYPE string.\n")
        mockUsageReferences.mockResolvedValue([makeRef("ZCALLER")])

        await tool.invoke(makeOptions({ objectName: "ZTEST", connectionId: "dev100" }), mockToken)

        expect(mockUsageReferences).toHaveBeenCalledWith(expect.any(String), 1, 0)
      })

      it("uses explicit line and character when provided", async () => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
        mockGetObjectSource.mockResolvedValue("REPORT ztest.\nWRITE 'hello'.\n")
        mockUsageReferences.mockResolvedValue([makeRef("ZCALLER")])

        await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", line: 5, character: 10 }),
          mockToken
        )

        expect(mockUsageReferences).toHaveBeenCalledWith(expect.any(String), 5, 10)
      })
    })

    describe("reference filtering", () => {
      const searchObj = {
        name: "ZTEST",
        type: "PROG/P",
        uri: "/sap/bc/adt/programs/programs/ztest"
      }

      beforeEach(() => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
      })

      it("filters by objectNamePattern using wildcards", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZCL_CUSTOM_CLASS", { type: "CLAS/OC" }),
          makeRef("CL_STANDARD_CLASS", { type: "CLAS/OC" }),
          makeRef("ZCL_ANOTHER", { type: "CLAS/OC" })
        ])

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            filter: { objectNamePattern: "ZCL_*" }
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("ZCL_CUSTOM_CLASS")
        expect(text).toContain("ZCL_ANOTHER")
        expect(text).not.toContain("CL_STANDARD_CLASS")
      })

      it("filters by objectTypes", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZPROG1", { type: "PROG/P" }),
          makeRef("ZCL_CLS", { type: "CLAS/OC" }),
          makeRef("ZPROG2", { type: "PROG/P" })
        ])

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            filter: { objectTypes: ["CLAS/OC"] }
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("ZCL_CLS")
        expect(text).not.toContain("ZPROG1")
        expect(text).not.toContain("ZPROG2")
      })

      it("excludeSystemObjects keeps only Z/Y objects", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZCL_CUSTOM", { type: "CLAS/OC" }),
          makeRef("CL_STANDARD", { type: "CLAS/OC" }),
          makeRef("YCL_ANOTHER", { type: "CLAS/OC" }),
          makeRef("/NAMESPACE/CLASS", { type: "CLAS/OC" })
        ])

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            filter: { excludeSystemObjects: true }
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("ZCL_CUSTOM")
        expect(text).toContain("YCL_ANOTHER")
        expect(text).not.toContain("CL_STANDARD")
        expect(text).not.toContain("/NAMESPACE/CLASS")
      })

      it("returns filtered-empty message when all refs excluded by filter", async () => {
        mockUsageReferences.mockResolvedValue([makeRef("CL_STANDARD", { type: "CLAS/OC" })])

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            filter: { excludeSystemObjects: true }
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("No references found after applying filters")
        expect(text).toContain("Total references before filtering")
      })

      it("combines multiple filters", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZCL_CUSTOM", { type: "CLAS/OC" }),
          makeRef("ZPROG_TEST", { type: "PROG/P" }),
          makeRef("CL_STANDARD", { type: "CLAS/OC" })
        ])

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            filter: { excludeSystemObjects: true, objectTypes: ["CLAS/OC"] }
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("ZCL_CUSTOM")
        expect(text).not.toContain("ZPROG_TEST") // filtered by type
        expect(text).not.toContain("CL_STANDARD") // filtered by system exclusion
      })

      it("shows filter statistics in result text", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZCL_CUSTOM", { type: "CLAS/OC" }),
          makeRef("CL_STD1", { type: "CLAS/OC" }),
          makeRef("CL_STD2", { type: "CLAS/OC" })
        ])

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            filter: { excludeSystemObjects: true }
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("Total references found: 3")
        expect(text).toContain("filtered 2")
      })
    })

    describe("pagination", () => {
      const searchObj = {
        name: "ZTEST",
        type: "PROG/P",
        uri: "/sap/bc/adt/programs/programs/ztest"
      }

      beforeEach(() => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
      })

      it("applies startIndex to skip earlier results", async () => {
        const refs = Array.from({ length: 5 }, (_, i) => makeRef(`ZOBJ_${i}`))
        mockUsageReferences.mockResolvedValue(refs)

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            startIndex: 3,
            maxResults: 50
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("ZOBJ_3")
        expect(text).toContain("ZOBJ_4")
        expect(text).not.toContain("ZOBJ_0")
        expect(text).not.toContain("ZOBJ_1")
        expect(text).not.toContain("ZOBJ_2")
      })

      it("limits results to maxResults", async () => {
        const refs = Array.from({ length: 10 }, (_, i) => makeRef(`ZOBJ_${i}`))
        mockUsageReferences.mockResolvedValue(refs)

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            maxResults: 3
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("ZOBJ_0")
        expect(text).toContain("ZOBJ_1")
        expect(text).toContain("ZOBJ_2")
        expect(text).not.toContain("ZOBJ_3")
      })

      it("returns empty-range message when startIndex exceeds available refs", async () => {
        mockUsageReferences.mockResolvedValue([makeRef("ZOBJ_0")])

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            startIndex: 100,
            maxResults: 50
          }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("No references found at index range")
        expect(text).toContain("Try a lower startIndex")
      })

      it("shows remaining count when more results exist", async () => {
        const refs = Array.from({ length: 10 }, (_, i) => makeRef(`ZOBJ_${i}`))
        mockUsageReferences.mockResolvedValue(refs)

        const result: any = await tool.invoke(
          makeOptions({
            objectName: "ZTEST",
            connectionId: "dev100",
            maxResults: 3,
            startIndex: 2
          }),
          mockToken
        )

        const text = result.parts[0].text
        // startIndex=2, maxResults=3 → showing items 2,3,4 out of 10 → 5 remaining
        expect(text).toContain("Remaining: 5")
        expect(text).toContain("startIndex=5")
      })
    })

    describe("result format and grouping", () => {
      const searchObj = {
        name: "ZTEST",
        type: "PROG/P",
        uri: "/sap/bc/adt/programs/programs/ztest"
      }

      beforeEach(() => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
      })

      it("groups multiple references to the same object", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZCL_CALLER", { type: "CLAS/OC", name: "METHOD_A" }),
          makeRef("ZCL_CALLER", { type: "CLAS/OC", name: "METHOD_B" })
        ])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        const text = result.parts[0].text
        // Should show "ZCL_CALLER (2 references)"
        expect(text).toContain("ZCL_CALLER")
        expect(text).toContain("2 reference")
      })

      it("includes type, name, package and URI in reference details", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZPROG_REPORT", {
            type: "PROG/P",
            name: "ZPROG_REPORT",
            pkg: "ZPACKAGE",
            desc: "Test Report",
            uri: "/sap/bc/adt/programs/zprog_report"
          })
        ])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("PROG/P")
        expect(text).toContain("ZPROG_REPORT")
        expect(text).toContain("ZPACKAGE")
        expect(text).toContain("Test Report")
        expect(text).toContain("/sap/bc/adt/programs/zprog_report")
      })

      it("shows summary with total references and unique objects", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZOBJ_A"),
          makeRef("ZOBJ_A"),
          makeRef("ZOBJ_B")
        ])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("Total References: 3")
        expect(text).toContain("Unique Objects: 2")
      })

      it("filters out refs without valid ABAPFullName identifier", async () => {
        mockUsageReferences.mockResolvedValue([
          makeRef("ZVALID_OBJ"),
          { objectIdentifier: "NotABAPFullName;ZINVALID", "adtcore:type": "PROG/P" },
          { objectIdentifier: undefined }
        ])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        const text = result.parts[0].text
        expect(text).toContain("ZVALID_OBJ")
        // The invalid refs should not appear (only 1 result)
        expect(text).toContain("Total References: 1")
      })
    })

    describe("empty results", () => {
      const searchObj = {
        name: "ZTEST",
        type: "PROG/P",
        uri: "/sap/bc/adt/programs/programs/ztest"
      }

      beforeEach(() => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
      })

      it("returns no-references message when usageReferences returns empty array", async () => {
        mockUsageReferences.mockResolvedValue([])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        expect(result.parts[0].text).toContain("No references found")
      })

      it("returns no-valid-references message when all refs lack ABAPFullName", async () => {
        mockUsageReferences.mockResolvedValue([
          { objectIdentifier: "BAD;NOPE" },
          { objectIdentifier: null }
        ])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        expect(result.parts[0].text).toContain("No valid references found")
      })

      it("includes searchTerm in no-references message", async () => {
        mockGetObjectSource.mockResolvedValue("REPORT ztest.\nMETHOD my_func.\nENDMETHOD.\n")
        mockUsageReferences.mockResolvedValue([])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", searchTerm: "my_func" }),
          mockToken
        )

        expect(result.parts[0].text).toContain("my_func")
      })
    })

    describe("includeSnippets", () => {
      const searchObj = {
        name: "ZTEST",
        type: "PROG/P",
        uri: "/sap/bc/adt/programs/programs/ztest"
      }

      beforeEach(() => {
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
      })

      it("does not call usageReferenceSnippets when includeSnippets is false", async () => {
        mockUsageReferences.mockResolvedValue([makeRef("ZCALLER")])

        await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", includeSnippets: false }),
          mockToken
        )

        expect(mockUsageReferenceSnippets).not.toHaveBeenCalled()
      })

      it("calls usageReferenceSnippets and includes snippet content when includeSnippets is true", async () => {
        const refs = [makeRef("ZCALLER")]
        mockUsageReferences.mockResolvedValue(refs)
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZCALLER",
            snippets: [
              { uri: { start: { line: 10 } }, content: "CALL METHOD ztest=>do_something." }
            ]
          }
        ])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", includeSnippets: true }),
          mockToken
        )

        expect(mockUsageReferenceSnippets).toHaveBeenCalled()
        expect(result.parts[0].text).toContain("Usage Snippets")
        expect(result.parts[0].text).toContain("CALL METHOD ztest=>do_something")
      })

      it("handles snippet retrieval error gracefully", async () => {
        mockUsageReferences.mockResolvedValue([makeRef("ZCALLER")])
        mockUsageReferenceSnippets.mockRejectedValue(new Error("snippet service down"))

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", includeSnippets: true }),
          mockToken
        )

        expect(result.parts[0].text).toContain("Could not retrieve usage snippets")
      })
    })

    describe("intent ranking", () => {
      const searchObj = {
        name: "ZTEST",
        type: "PROG/P",
        uri: "/sap/bc/adt/programs/programs/ztest"
      }
      const input = {
        objectName: "ZTEST",
        connectionId: "dev100",
        includeSnippets: true,
        intent: " Find writers "
      }
      const readFeature = readSystemOneFeature as Mock
      const score = scoreSystemOneCandidates as Mock

      beforeEach(() => {
        readFeature.mockReset()
        score.mockReset()
        mockSearcher.searchObjects.mockResolvedValue([searchObj])
        mockUsageReferences.mockResolvedValue([makeRef("ZA"), makeRef("ZB"), makeRef("ZC")])
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [{ uri: { start: { line: 4 } }, content: "ztest=>write( )." }]
          },
          {
            objectIdentifier: "ABAPFullName;ZB",
            snippets: [{ uri: { start: { line: 9 } }, content: "ztest=>read( )." }]
          }
        ])
        readFeature.mockReturnValue({ engine: "jev", cutoff: 0.5 })
        score.mockResolvedValue([0.9, 0.1])
      })

      it("fetches snippets once and shows only the kept references and their snippets", async () => {
        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const text = result.parts[0].text

        expect(mockUsageReferenceSnippets).toHaveBeenCalledTimes(1)
        expect(text).toContain("Showing 1 of 2 references")
        expect(text).toContain("1 lower-scored references are hidden")
        expect(text).toContain("1 references had no source snippet")
        expect(text).toContain("ztest=>write( ).")
        expect(text).not.toContain("ztest=>read( ).")
        expect(text).toContain("ZA (")
        expect(text).toContain("ZC (")
        expect(text).not.toContain("ZB (")
      })

      it("sends the intent and target as state and the snippet inside the question", async () => {
        await tool.invoke(makeOptions({ ...input, searchTerm: "write" }), mockToken)

        const options = score.mock.calls[0][0]
        expect(readFeature).toHaveBeenCalledWith("findUsages")
        expect(options).toMatchObject({
          feature: "findUsages",
          engine: "jev",
          batchSize: 10,
          state: { intent: "Find writers", target: { name: "ZTEST", symbol: "WRITE" } }
        })
        expect(options.candidates.map((candidate: any) => candidate.reference.fullName)).toEqual([
          "ZA",
          "ZB"
        ])
        expect(options.question(options.candidates[0])).toMatchObject({
          type: "noul",
          instructions: { candidate: { object: "ZA", snippet: "Line 4: ztest=>write( )." } }
        })
      })

      it("ranks the resolved symbol for a positional search without a searchTerm", async () => {
        mockGetObjectSource.mockResolvedValue("CLASS ztest DEFINITION.\n  METHODS save.\nENDCLASS.")

        const result: any = await tool.invoke(
          makeOptions({ ...input, line: 2, character: 10 }),
          mockToken
        )

        expect(mockUsageReferences).toHaveBeenCalledWith(`${searchObj.uri}/source/main`, 2, 10)
        expect(result.parts[0].text).toContain("Analyzing symbol at position: `save`")
        expect(score.mock.calls[0][0].state.target.symbol).toBe("save")
      })

      it("scores additional snippets and keeps a reference when its sixth snippet matches", async () => {
        const snippets = [1, 10, 20, 30, 40, 50].map((line, index) => ({
          uri: { start: { line } },
          content: index === 5 ? "ztest=>write( )." : `ztest=>read( '${"X".repeat(600)}' ).`
        }))
        mockUsageReferenceSnippets.mockResolvedValue([
          { objectIdentifier: "ABAPFullName;ZA", snippets },
          {
            objectIdentifier: "ABAPFullName;ZB",
            snippets: [{ uri: { start: { line: 9 } }, content: "ztest=>read( )." }]
          }
        ])
        score.mockResolvedValue([0.3, 0.2, 0.1, 0.15, 0.12, 0.9, 0.1])

        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const options = score.mock.calls[0][0]

        expect(options.candidates).toHaveLength(7)
        expect(options.question(options.candidates[5]).instructions.candidate.snippet).toBe(
          "Line 50: ztest=>write( )."
        )
        expect(result.parts[0].text).toContain("ZA (1 reference)")
        expect(result.parts[0].text).not.toContain("ZB (")
        expect(result.parts[0].text).toContain("Showing 1 of 2 references")
        const text = result.parts[0].text
        expect(text).toContain("Line 50: ztest=>write( ).")
        expect(text).not.toContain("Line 1:")
        expect(text).not.toContain("Line 10:")
        expect(text).not.toContain("Line 20:")
        expect(text).toContain("5 lower-scored snippet groups are hidden too")
        expect(mockUsageReferenceSnippets).toHaveBeenCalledTimes(1)
      })

      it("judges a statement split across nearby snippets as one candidate and shows its lines in order", async () => {
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [
              { uri: { start: { line: 300 } }, content: "DATA lv_matnr TYPE ztest-matnr." },
              { uri: { start: { line: 123 } }, content: "SELECT matnr meins" },
              { uri: { start: { line: 124 } }, content: "FROM ztest" },
              { uri: { start: { line: 127 } }, content: "WHERE matnr = lv_matnr." }
            ]
          }
        ])
        score.mockResolvedValue([0.9, 0.1])

        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const options = score.mock.calls[0][0]
        const text = result.parts[0].text

        expect(options.candidates).toHaveLength(2)
        expect(options.question(options.candidates[0]).instructions.candidate.snippet).toBe(
          "Line 123: SELECT matnr meins\nLine 124: FROM ztest\n...\nLine 127: WHERE matnr = lv_matnr."
        )
        expect(options.question(options.candidates[1]).instructions.candidate.snippet).toBe(
          "Line 300: DATA lv_matnr TYPE ztest-matnr."
        )
        expect(text).toContain("Line 123: SELECT matnr meins")
        expect(text.indexOf("Line 123:")).toBeLessThan(text.indexOf("Line 124:"))
        expect(text.indexOf("Line 124:")).toBeLessThan(text.indexOf("Line 127:"))
        expect(text).not.toContain("Line 300:")
        expect(text).not.toContain("\n...\n")
      })

      it("starts a new candidate when nearby snippets would exceed the context budget", async () => {
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [1, 2].map(line => ({
              uri: { start: { line } },
              content: `ztest=>write( '${"X".repeat(1000)}' ).`
            }))
          }
        ])
        score.mockResolvedValue([0.9, 0.1])

        await tool.invoke(makeOptions(input), mockToken)

        expect(score.mock.calls[0][0].candidates).toHaveLength(2)
      })

      it.each([0, 10, 20])(
        "preserves the matching line in long snippets at index %s",
        async index => {
          const matchedLine = "ztest=>write( )."
          const content = Array.from({ length: 21 }, (_, line) =>
            line === index ? matchedLine : `* ${"context".repeat(40)}`
          ).join("\n")
          mockUsageReferenceSnippets.mockResolvedValue([
            {
              objectIdentifier: "ABAPFullName;ZA",
              snippets: [{ uri: { start: { line: 4 } }, content }]
            }
          ])
          score.mockImplementation(async options =>
            options.candidates.map((candidate: any) =>
              options.question(candidate).instructions.candidate.snippet.includes(matchedLine)
                ? 0.9
                : 0.1
            )
          )

          const result: any = await tool.invoke(makeOptions(input), mockToken)
          const options = score.mock.calls[0][0]
          const evidence = options.question(options.candidates[0]).instructions.candidate.snippet

          expect(evidence).toContain(matchedLine)
          expect(evidence.length).toBeLessThanOrEqual(1500)
          expect(result.parts[0].text).toContain(content)
        }
      )

      it("preserves a matching line longer than the clipping budget", async () => {
        const matchedLine = `ztest=>write( '${"X".repeat(1600)}' ).`
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [
              { uri: { start: { line: 4 } }, content: `* before\n${matchedLine}\n* after` }
            ]
          }
        ])
        score.mockResolvedValue([0.9])

        await tool.invoke(makeOptions(input), mockToken)
        const options = score.mock.calls[0][0]

        expect(options.question(options.candidates[0]).instructions.candidate.snippet).toBe(
          matchedLine
        )
      })

      it("preserves every target occurrence rather than clipping around the first mention", async () => {
        const content = `* ZTEST context\n${"* context\n".repeat(200)}ztest=>write( ).`
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [{ uri: { start: { line: 4 } }, content }]
          }
        ])
        score.mockResolvedValue([0.9])

        await tool.invoke(makeOptions(input), mockToken)
        const options = score.mock.calls[0][0]
        const evidence = options.question(options.candidates[0]).instructions.candidate.snippet

        expect(evidence).toContain("* ZTEST context")
        expect(evidence).toContain("ztest=>write( ).")
      })

      it("keeps original source offsets when case conversion would expand context characters", async () => {
        const matchedLine = "ztest=>write( )."
        const content = `* ${"\u00df".repeat(1800)}\n${matchedLine}\n${"* context\n".repeat(200)}`
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [{ uri: { start: { line: 4 } }, content }]
          }
        ])
        score.mockResolvedValue([0.9])

        await tool.invoke(makeOptions(input), mockToken)
        const options = score.mock.calls[0][0]
        const evidence = options.question(options.candidates[0]).instructions.candidate.snippet

        expect(evidence).toContain(matchedLine)
        expect(evidence.length).toBeLessThanOrEqual(1500)
      })

      it("keeps long snippets intact when the target cannot be located", async () => {
        const content = `${"* context\n".repeat(200)}CALL FUNCTION 'OTHER'.`
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [{ uri: { start: { line: 4 } }, content }]
          }
        ])
        score.mockResolvedValue([0.9])

        await tool.invoke(makeOptions(input), mockToken)
        const options = score.mock.calls[0][0]

        expect(options.question(options.candidates[0]).instructions.candidate.snippet).toBe(
          `Line 4: ${content}`
        )
      })

      it("keeps SAP snippet order for equal scores", async () => {
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: Array.from({ length: 6 }, (_, index) => ({
              uri: { start: { line: index + 1 } },
              content: `ztest=>write_${index + 1}( ).`
            }))
          }
        ])
        score.mockResolvedValue([0.9, 0.9])

        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const text = result.parts[0].text

        expect(score.mock.calls[0][0].candidates).toHaveLength(2)
        expect(text.indexOf("Line 1:")).toBeLessThan(text.indexOf("Line 2:"))
        expect(text.indexOf("Line 4:")).toBeLessThan(text.indexOf("Line 5:"))
        expect(text).not.toContain("Line 6:")
      })

      it("shows the best group's lines first, then the next group, up to the display limit", async () => {
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [1, 2, 3, 50, 51, 52, 53].map(line => ({
              uri: { start: { line } },
              content: `ztest=>write_${line}( ).`
            }))
          }
        ])
        score.mockResolvedValue([0.6, 0.9])

        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const text = result.parts[0].text

        expect(score.mock.calls[0][0].candidates).toHaveLength(2)
        for (const line of [50, 51, 52, 53, 1])
          expect(text).toContain(`Line ${line}: ztest=>write_${line}( ).`)
        expect(text.indexOf("Line 53:")).toBeLessThan(text.indexOf("Line 1:"))
        expect(text).not.toContain("Line 2:")
        expect(text).not.toContain("snippet groups are hidden")
      })

      it("never groups more snippets than it displays", async () => {
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: Array.from({ length: 7 }, (_, index) => ({
              uri: { start: { line: index + 1 } },
              content: `ztest=>write_${index + 1}( ).`
            }))
          }
        ])
        score.mockResolvedValue([0.9, 0.1])

        await tool.invoke(makeOptions(input), mockToken)
        const options = score.mock.calls[0][0]

        expect(options.candidates).toHaveLength(2)
        expect(options.candidates[0].indexes).toEqual([0, 1, 2, 3, 4])
        expect(options.candidates[1].indexes).toEqual([5, 6])
      })

      it.each(["off", "no intent", "failed", "below cutoff"])(
        "preserves SAP snippet order when ranking is %s",
        async mode => {
          mockUsageReferenceSnippets.mockResolvedValue([
            {
              objectIdentifier: "ABAPFullName;ZA",
              snippets: Array.from({ length: 6 }, (_, index) => ({
                uri: { start: { line: index + 1 } },
                content: `ztest=>read_${index + 1}( ).`
              }))
            }
          ])
          if (mode === "off") readFeature.mockReturnValue(undefined)
          score.mockResolvedValue(mode === "failed" ? undefined : [0.1, 0.2])

          const result: any = await tool.invoke(
            makeOptions({ ...input, intent: mode === "no intent" ? undefined : input.intent }),
            mockToken
          )
          const text = result.parts[0].text

          expect(text.indexOf("Line 1:")).toBeLessThan(text.indexOf("Line 2:"))
          expect(text.indexOf("Line 4:")).toBeLessThan(text.indexOf("Line 5:"))
          expect(text).not.toContain("Line 6:")
          if (mode === "off" || mode === "no intent") expect(score).not.toHaveBeenCalled()
        }
      )

      it.each(["Off", "without intent", "cancelled", "page too large"])(
        "does not inspect undisplayed snippets when ranking is %s",
        async mode => {
          if (mode === "Off") readFeature.mockReturnValue(undefined)
          if (mode === "page too large")
            mockUsageReferences.mockResolvedValue([
              makeRef("ZA"),
              ...Array.from({ length: 100 }, (_, index) => makeRef(`ZR${index}`))
            ])
          const readUnusedSnippet = vi.fn(() => {
            throw new Error("Undisplayed snippet must not be read when ranking is skipped")
          })
          const snippets = Array.from({ length: 6 }, (_, index) => ({
            uri: { start: { line: index + 1 } },
            content: `ztest=>read_${index + 1}( ).`
          }))
          Object.defineProperty(snippets[5], "content", { get: readUnusedSnippet })
          mockUsageReferenceSnippets.mockResolvedValue([
            {
              objectIdentifier: "ABAPFullName;ZA",
              snippets
            }
          ])

          const result: any = await tool.invoke(
            makeOptions({
              ...input,
              intent: mode === "without intent" ? undefined : input.intent,
              maxResults: mode === "page too large" ? 101 : undefined
            }),
            mode === "cancelled" ? { ...mockToken, isCancellationRequested: true } : mockToken
          )

          expect(score).not.toHaveBeenCalled()
          expect(readUnusedSnippet).not.toHaveBeenCalled()
          expect(result.parts[0].text).toContain("Line 5: ztest=>read_5( ).")
          expect(result.parts[0].text).not.toContain("Line 6: ztest=>read_6( ).")
        }
      )

      it.each([
        { content: undefined, matches: "4-7" },
        { content: "", matches: "4-7" },
        { content: "  \n  ", matches: "4-7" },
        { content: undefined, matches: undefined }
      ])("keeps references unranked when snippet content is %j", async snippet => {
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [{ uri: { start: { line: 4 } }, content: "ztest=>write( )." }]
          },
          {
            objectIdentifier: "ABAPFullName;ZB",
            snippets: [{ uri: { start: { line: 9 } }, ...snippet }]
          }
        ])
        score.mockResolvedValue([0.9])

        const result: any = await tool.invoke(makeOptions(input), mockToken)

        expect(
          score.mock.calls[0][0].candidates.map((candidate: any) => candidate.reference.fullName)
        ).toEqual(["ZA"])
        expect(result.parts[0].text).toContain("2 references had no source snippet")
        expect(result.parts[0].text).toContain("ZB (")
        expect(result.parts[0].text).toContain("ZC (")
      })

      it("makes no model request when every snippet lacks source content", async () => {
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [{ uri: { start: { line: 4 } }, matches: "4-7" }]
          }
        ])

        const result: any = await tool.invoke(makeOptions(input), mockToken)

        expect(score).not.toHaveBeenCalled()
        expect(result.parts[0].text).toContain("no source snippets could be retrieved")
        for (const name of ["ZA (", "ZB (", "ZC ("]) expect(result.parts[0].text).toContain(name)
      })

      it.each(["", "   ", "\n  \n"])(
        "keeps directly fetched excerpts unranked when source content is %j",
        async content => {
          mockUsageReferences.mockResolvedValue([
            makeRef("ZA"),
            {
              objectIdentifier: "",
              isResult: true,
              "adtcore:name": "ZMETADATA",
              "adtcore:type": "PROG/P",
              uri: "/sap/bc/adt/programs/programs/zmetadata/source/main#start=1,0"
            }
          ])
          mockGetObjectSource.mockImplementation(async (uri: string) =>
            uri.includes("/zmetadata/") ? content : "REPORT ztest.\nWRITE 'hello'.\n"
          )
          score.mockResolvedValue([0.9])

          const result: any = await tool.invoke(makeOptions(input), mockToken)

          expect(
            score.mock.calls[0][0].candidates.map((candidate: any) => candidate.reference.fullName)
          ).toEqual(["ZA"])
          expect(result.parts[0].text).toContain("1 references had no source snippet")
          expect(result.parts[0].text).toContain("ZMETADATA (")
        }
      )

      it("preserves placeholder snippet output while the feature is Off", async () => {
        readFeature.mockReturnValue(undefined)
        mockUsageReferenceSnippets.mockResolvedValue([
          {
            objectIdentifier: "ABAPFullName;ZA",
            snippets: [{ uri: { start: { line: 4 } }, matches: "4-7" }]
          },
          {
            objectIdentifier: "ABAPFullName;ZB",
            snippets: [{ uri: { start: { line: 9 } } }]
          }
        ])

        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const baseline: any = await tool.invoke(
          makeOptions({ ...input, intent: undefined }),
          mockToken
        )

        expect(score).not.toHaveBeenCalled()
        expect(result.parts[0].text).toBe(baseline.parts[0].text)
        expect(result.parts[0].text).toContain("Line 4: 4-7")
        expect(result.parts[0].text).toContain("Line 9: No content")
      })

      it("is skipped and fetches no snippets when includeSnippets is not set", async () => {
        await tool.invoke(makeOptions({ ...input, includeSnippets: undefined }), mockToken)
        expect(score).not.toHaveBeenCalled()
        expect(mockUsageReferenceSnippets).not.toHaveBeenCalled()
      })

      it("is skipped while the feature is Off or without an intent", async () => {
        readFeature.mockReturnValue(undefined)
        await tool.invoke(makeOptions(input), mockToken)
        readFeature.mockReturnValue({ engine: "jev", cutoff: 0.5 })
        await tool.invoke(makeOptions({ ...input, intent: "  " }), mockToken)
        expect(score).not.toHaveBeenCalled()
      })

      it("returns the same text as without intent when scoring fails", async () => {
        score.mockResolvedValue(undefined)
        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const baseline: any = await tool.invoke(
          makeOptions({ ...input, intent: undefined }),
          mockToken
        )
        expect(result.parts[0].text).toBe(baseline.parts[0].text)
      })

      it("returns every reference when none reaches the cutoff", async () => {
        score.mockResolvedValue([0.2, 0.1])
        const result: any = await tool.invoke(makeOptions(input), mockToken)
        const text = result.parts[0].text
        expect(text).toContain("scored at least 0.5")
        for (const name of ["ZA (", "ZB (", "ZC ("]) expect(text).toContain(name)
      })

      it("does not rank a page larger than 100 references", async () => {
        mockUsageReferences.mockResolvedValue(
          Array.from({ length: 101 }, (_, index) => makeRef(`ZR${index}`))
        )
        const result: any = await tool.invoke(makeOptions({ ...input, maxResults: 101 }), mockToken)
        expect(score).not.toHaveBeenCalled()
        expect(result.parts[0].text).toContain("Not ranked: this page has 101 references")
      })

      it("rejects an intent that is not text", async () => {
        await expect(tool.invoke(makeOptions({ ...input, intent: 5 }), mockToken)).rejects.toThrow(
          "intent must be text"
        )
      })
    })

    describe("error paths", () => {
      it("returns error when usageReferences call fails", async () => {
        mockSearcher.searchObjects.mockResolvedValue([
          { name: "ZTEST", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/ztest" }
        ])
        mockUsageReferences.mockRejectedValue(new Error("ADT connection lost"))

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        expect(result.parts[0].text).toContain("Where-used search failed")
        expect(result.parts[0].text).toContain("ADT connection lost")
      })

      it("returns error when searchTerm specified but source cannot be fetched", async () => {
        mockSearcher.searchObjects.mockResolvedValue([
          { name: "ZTEST", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/ztest" }
        ])
        // Both getObjectSource calls fail
        mockGetObjectSource.mockRejectedValue(new Error("source unavailable"))

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100", searchTerm: "MY_VAR" }),
          mockToken
        )

        expect(result.parts[0].text).toContain("Could not access source")
      })

      it("continues without source when no searchTerm and source fetch fails", async () => {
        mockSearcher.searchObjects.mockResolvedValue([
          { name: "ZTEST", type: "PROG/P", uri: "/sap/bc/adt/programs/programs/ztest" }
        ])
        mockGetObjectSource.mockRejectedValue(new Error("source unavailable"))
        mockUsageReferences.mockResolvedValue([makeRef("ZCALLER")])

        const result: any = await tool.invoke(
          makeOptions({ objectName: "ZTEST", connectionId: "dev100" }),
          mockToken
        )

        // Should still succeed since searchTerm was not required
        expect(result.parts[0].text).toContain("ZCALLER")
      })

      it("passes objectType to searchObjects when provided", async () => {
        mockSearcher.searchObjects.mockResolvedValue([])

        await tool.invoke(
          makeOptions({ objectName: "ZTEST", objectType: "CLAS/OC", connectionId: "dev100" }),
          mockToken
        )

        expect(mockSearcher.searchObjects).toHaveBeenCalledWith("ZTEST", ["CLAS"], 1)
      })
    })
  })
})
