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

import { GetAbapObjectWorkspaceUriTool } from "./getWorkspaceUriTool"
import { getOrCreateClient, getOrCreateRoot } from "../../adt/conections"
import { logTelemetry } from "../telemetry"
import type { Mock } from "vitest"

const mockToken = {} as any

function makeOptions(input: any = {}) {
  return { input } as any
}

const mockClient = { searchObject: vi.fn() }
const mockRoot = { findByAdtUri: vi.fn() }

describe("GetAbapObjectWorkspaceUriTool", () => {
  let tool: GetAbapObjectWorkspaceUriTool

  beforeEach(() => {
    tool = new GetAbapObjectWorkspaceUriTool()
    vi.clearAllMocks()
    ;(getOrCreateClient as Mock).mockResolvedValue(mockClient)
    ;(getOrCreateRoot as Mock).mockResolvedValue(mockRoot)
  })

  describe("prepareInvocation", () => {
    it("returns invocation message with object name and type", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZCLASS", objectType: "CLAS/OC", connectionId: "dev100" }),
        mockToken
      )
      expect(result.invocationMessage).toContain("ZCLASS")
      expect(result.invocationMessage).toContain("CLAS/OC")
    })

    it("includes all fields in confirmation message", async () => {
      const result = await tool.prepareInvocation(
        makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "dev100" }),
        mockToken
      )
      const msgText = (result.confirmationMessages as any).message.text
      expect(msgText).toContain("ZPROG")
      expect(msgText).toContain("PROG/P")
      expect(msgText).toContain("dev100")
    })
  })

  describe("invoke", () => {
    it("awaits first-use client initialization before searching or resolving the root", async () => {
      let resolveClient!: (client: typeof mockClient) => void
      ;(getOrCreateClient as Mock).mockReturnValueOnce(
        new Promise<typeof mockClient>(resolve => {
          resolveClient = resolve
        })
      )
      mockClient.searchObject.mockResolvedValue([
        {
          "adtcore:name": "ZPROG",
          "adtcore:type": "PROG/P",
          "adtcore:uri": "/sap/bc/adt/programs/programs/zprog"
        }
      ])
      mockRoot.findByAdtUri.mockResolvedValue({ path: "/System Library/ZPROG" })

      const pending = tool.invoke(
        makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "dev100" }),
        mockToken
      )
      expect(mockClient.searchObject).not.toHaveBeenCalled()
      expect(getOrCreateRoot).not.toHaveBeenCalled()
      resolveClient(mockClient)

      const result: any = await pending
      expect(result.parts[0].text).toContain("adt://dev100/System Library/ZPROG")
      expect(mockClient.searchObject).toHaveBeenCalledWith("ZPROG", "PROG/P")
    })

    it("logs telemetry", async () => {
      mockClient.searchObject.mockResolvedValue([
        {
          "adtcore:name": "ZPROG",
          "adtcore:type": "PROG/P",
          "adtcore:uri": "/sap/bc/adt/programs/programs/zprog"
        }
      ])
      mockRoot.findByAdtUri.mockResolvedValue({
        path: "/System%20Library/Source%20Code%20Library/Programs/ZPROG"
      })
      await tool.invoke(
        makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "dev100" }),
        mockToken
      )
      expect(logTelemetry).toHaveBeenCalledWith("tool_get_abap_object_workspace_uri_called", {
        connectionId: "dev100"
      })
    })

    it("normalizes connectionId to lowercase", async () => {
      mockClient.searchObject.mockResolvedValue([
        {
          "adtcore:name": "ZPROG",
          "adtcore:type": "PROG/P",
          "adtcore:uri": "/sap/bc/adt/programs/programs/zprog"
        }
      ])
      mockRoot.findByAdtUri.mockResolvedValue({ path: "/path/ZPROG" })
      await tool.invoke(
        makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "DEV100" }),
        mockToken
      )
      expect(getOrCreateClient).toHaveBeenCalledWith("dev100")
    })

    it("returns workspace URI on success", async () => {
      mockClient.searchObject.mockResolvedValue([
        {
          "adtcore:name": "ZPROG",
          "adtcore:type": "PROG/P",
          "adtcore:uri": "/sap/bc/adt/programs/programs/zprog",
          "adtcore:packageName": "$TMP",
          "adtcore:description": "Test program"
        }
      ])
      mockRoot.findByAdtUri.mockResolvedValue({ path: "/System Library/ZPROG" })
      const result: any = await tool.invoke(
        makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "dev100" }),
        mockToken
      )
      expect(result.parts[0].text).toContain("adt://dev100")
      expect(result.parts[0].text).toContain("ZPROG")
    })

    it("throws when exact match not found", async () => {
      mockClient.searchObject.mockResolvedValue([
        {
          "adtcore:name": "ZPROG_OTHER",
          "adtcore:type": "PROG/P",
          "adtcore:uri": "/sap/bc/adt/..."
        }
      ])
      await expect(
        tool.invoke(
          makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "dev100" }),
          mockToken
        )
      ).rejects.toThrow("not found")
    })

    it("throws when multiple objects found", async () => {
      mockClient.searchObject.mockResolvedValue([
        { "adtcore:name": "ZPROG", "adtcore:type": "PROG/P", "adtcore:uri": "/uri1" },
        { "adtcore:name": "ZPROG", "adtcore:type": "PROG/P", "adtcore:uri": "/uri2" }
      ])
      await expect(
        tool.invoke(
          makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "dev100" }),
          mockToken
        )
      ).rejects.toThrow("Multiple objects found")
    })

    it("throws when workspace path cannot be resolved", async () => {
      mockClient.searchObject.mockResolvedValue([
        {
          "adtcore:name": "ZPROG",
          "adtcore:type": "PROG/P",
          "adtcore:uri": "/sap/bc/adt/programs/programs/zprog"
        }
      ])
      mockRoot.findByAdtUri.mockResolvedValue(null)
      await expect(
        tool.invoke(
          makeOptions({ objectName: "ZPROG", objectType: "PROG/P", connectionId: "dev100" }),
          mockToken
        )
      ).rejects.toThrow("Failed to get workspace URI")
    })

    it("throws when searchObject returns empty array", async () => {
      mockClient.searchObject.mockResolvedValue([])
      await expect(
        tool.invoke(
          makeOptions({ objectName: "MISSING", objectType: "PROG/P", connectionId: "dev100" }),
          mockToken
        )
      ).rejects.toThrow("not found")
    })
  })
})
