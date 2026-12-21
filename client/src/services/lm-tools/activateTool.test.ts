const mocks = vi.hoisted(() => ({
  findByAdtUri: vi.fn()
}))

vi.mock("vscode", () => ({
  Uri: {
    parse: vi.fn(function (url: string) {
      const match = url.match(/^([^:]+):\/\/([^\/]*)(.*)$/)
      return {
        scheme: match?.[1] ?? "",
        authority: match?.[2] ?? "",
        path: match?.[3] ?? "",
        toString: () => url
      }
    }),
    from: vi.fn(function (parts: { scheme: string; authority: string; path: string }) {
      return {
        toString: () => `${parts.scheme}://${parts.authority}${parts.path}`
      }
    })
  },
  LanguageModelTextPart: vi.fn(function (t: string) {
    return { value: t }
  }),
  LanguageModelToolResult: vi.fn(function (content: any[]) {
    return { content }
  }),
  MarkdownString: vi.fn(function (value: string) {
    return { value }
  }),
  window: {
    createOutputChannel: vi.fn(function () {
      return {
        appendLine: vi.fn(),
        show: vi.fn(),
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn()
      }
    })
  }
}))

vi.mock("../../adt/conections", () => ({
  getClient: vi.fn(),
  getOrCreateClient: vi.fn(),
  getOrCreateRoot: vi.fn(async () => ({ findByAdtUri: mocks.findByAdtUri }))
}))

vi.mock("../../adt/operations/AdtObjectActivator", () => ({
  AdtObjectActivator: {
    get: vi.fn()
  }
}))

vi.mock("../telemetry", () => ({
  logTelemetry: vi.fn()
}))

vi.mock("./toolGuard", () => ({
  assertToolInvocationAuthorized: vi.fn(),
  isToolInvocationAuthorized: vi.fn(function () {
    return true
  })
}))

vi.mock("../../listeners", () => ({
  showHideActivate: vi.fn()
}))

import { ActivateTool } from "./activateTool"
import { getClient, getOrCreateClient, getOrCreateRoot } from "../../adt/conections"
import { AdtObjectActivator } from "../../adt/operations/AdtObjectActivator"
import type { Mock } from "vitest"

const mockToken = {} as any
const inactiveObject = {
  "adtcore:name": "ZTEST_I01",
  "adtcore:type": "PROG/I",
  "adtcore:uri": "/sap/bc/adt/programs/includes/ztest_i01",
  "adtcore:parentUri": "/sap/bc/adt/programs/programs/ztest",
  user: "DEVELOPER",
  deleted: false
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getClient).mockImplementation(() => {
    throw new Error("No existing client")
  })
  mocks.findByAdtUri.mockImplementation(async (uri: string) => ({
    path: uri.replace("/sap/bc/adt", "/Source Library")
  }))
})

describe("ActivateTool", () => {
  let tool: ActivateTool

  beforeEach(() => {
    tool = new ActivateTool()
  })

  describe("invoke", () => {
    test("gets and filters inactive objects without a pre-existing client", async () => {
      const mockActivator = {
        getInactiveObjects: vi.fn().mockResolvedValue([
          inactiveObject,
          {
            ...inactiveObject,
            "adtcore:name": "ZOTHER",
            "adtcore:uri": "/sap/bc/adt/programs/includes/zother"
          }
        ])
      }
      ;(AdtObjectActivator.get as Mock).mockReturnValue(mockActivator)

      const result = await tool.invoke(
        {
          input: {
            action: "get_inactive_objects",
            connectionId: "dev100",
            regex: "I01$"
          }
        } as any,
        mockToken
      )

      const payload = JSON.parse((result as any).content[0].value)
      expect(payload.count).toBe(1)
      expect(getClient).not.toHaveBeenCalled()
      expect(getOrCreateClient).not.toHaveBeenCalled()
      expect(AdtObjectActivator.get).toHaveBeenCalledWith("dev100")
      expect(payload.objects[0]).toMatchObject({
        name: "ZTEST_I01",
        url: "adt://dev100/sap/bc/adt/programs/includes/ztest_i01",
        workspaceUri: "adt://dev100/Source Library/programs/includes/ztest_i01"
      })
      expect(mocks.findByAdtUri).toHaveBeenCalledWith(
        "/sap/bc/adt/programs/includes/ztest_i01",
        false
      )
    })

    test("keeps an inactive object visible when no workspace URI can be resolved", async () => {
      mocks.findByAdtUri.mockRejectedValue(new Error("not mapped"))
      const mockActivator = {
        getInactiveObjects: vi.fn().mockResolvedValue([inactiveObject])
      }
      ;(AdtObjectActivator.get as Mock).mockReturnValue(mockActivator)

      const result = await tool.invoke(
        {
          input: {
            action: "get_inactive_objects",
            connectionId: "dev100"
          }
        } as any,
        mockToken
      )

      const payload = JSON.parse((result as any).content[0].value)
      expect(payload.objects[0]).toMatchObject({
        name: "ZTEST_I01",
        url: "adt://dev100/sap/bc/adt/programs/includes/ztest_i01"
      })
      expect(payload.objects[0]).not.toHaveProperty("workspaceUri")
    })

    test("activates URLs in one batch and reports verified results", async () => {
      const relatedInclude = {
        ...inactiveObject,
        "adtcore:name": "ZTEST_C01",
        "adtcore:uri": "/sap/bc/adt/programs/includes/ztest_c01"
      }
      const mockActivator = {
        activateMultiple: vi.fn().mockResolvedValue({
          ok: true,
          availableCount: 2,
          selectedCount: 2,
          selectedObjects: [inactiveObject, relatedInclude],
          stillInactiveObjects: [],
          relatedStillInactive: [],
          notInactiveUris: []
        })
      }
      ;(AdtObjectActivator.get as Mock).mockReturnValue(mockActivator)

      const url = "adt://dev100/sap/bc/adt/programs/includes/ztest_i01"
      const relatedUrl = "adt://dev100/sap/bc/adt/programs/includes/ztest_c01"
      const result = await tool.invoke(
        {
          input: {
            action: "activate",
            connectionId: "dev100",
            urls: [url, relatedUrl]
          }
        } as any,
        mockToken
      )

      expect(mockActivator.activateMultiple).toHaveBeenCalledWith(false, [
        "/sap/bc/adt/programs/includes/ztest_i01",
        "/sap/bc/adt/programs/includes/ztest_c01"
      ])
      const payload = JSON.parse((result as any).content[0].value)
      expect(payload.status).toBe("success")
      expect(payload.activatedObjects).toHaveLength(2)
      expect(payload.stillInactiveObjects).toBeUndefined()
      expect(payload.relatedStillInactive).toBeUndefined()
    })

    test("reports related objects that were left inactive", async () => {
      const mainProgram = {
        ...inactiveObject,
        "adtcore:name": "ZTEST",
        "adtcore:type": "PROG/P",
        "adtcore:uri": "/sap/bc/adt/programs/programs/ztest"
      }
      const summary =
        "Activated 1 object, but related objects that were not requested are still inactive: ZTEST"
      const mockActivator = {
        activateMultiple: vi.fn().mockResolvedValue({
          ok: true,
          summary,
          availableCount: 2,
          selectedCount: 1,
          selectedObjects: [inactiveObject],
          stillInactiveObjects: [],
          relatedStillInactive: [mainProgram],
          notInactiveUris: []
        })
      }
      ;(AdtObjectActivator.get as Mock).mockReturnValue(mockActivator)

      const result = await tool.invoke(
        {
          input: {
            action: "activate",
            connectionId: "dev100",
            urls: ["adt://dev100/sap/bc/adt/programs/includes/ztest_i01"]
          }
        } as any,
        mockToken
      )

      const payload = JSON.parse((result as any).content[0].value)
      expect(payload.status).toBe("success")
      expect(payload.summary).toBe(summary)
      expect(payload.activatedObjects).toHaveLength(1)
      expect(payload.relatedStillInactive).toHaveLength(1)
      expect(payload.relatedStillInactive[0]).toMatchObject({
        name: "ZTEST",
        url: "adt://dev100/sap/bc/adt/programs/programs/ztest"
      })
    })

    test("does not report unverified objects as activated after relogin", async () => {
      const summary = "Login successful. Please retry the operation."
      vi.mocked(AdtObjectActivator.get).mockReturnValue({
        activateMultiple: vi.fn().mockResolvedValue({
          ok: false,
          summary,
          activationStateUnknown: true,
          selectedObjects: [inactiveObject],
          stillInactiveObjects: [],
          relatedStillInactive: [],
          notInactiveUris: []
        })
      } as never)

      const result = await tool.invoke(
        {
          input: {
            action: "activate",
            connectionId: "dev100",
            urls: ["adt://dev100/sap/bc/adt/programs/includes/ztest_i01"]
          }
        } as any,
        mockToken
      )

      expect(JSON.parse((result as any).content[0].value)).toMatchObject({
        status: "failed",
        summary,
        activationStateUnknown: true,
        activatedObjects: []
      })
    })

    test("rejects activation URLs for another connection", async () => {
      await expect(
        tool.invoke(
          {
            input: {
              action: "activate",
              connectionId: "dev100",
              urls: ["adt://qas100/sap/bc/adt/programs/includes/ztest_i01"]
            }
          } as any,
          mockToken
        )
      ).rejects.toThrow("belongs to connection qas100")
    })
  })

  describe("prepareInvocation", () => {
    test("returns activation count without an existing client", () => {
      const result = tool.prepareInvocation!(
        {
          input: {
            action: "activate",
            connectionId: "dev100",
            urls: [
              "adt://dev100/sap/bc/adt/programs/includes/ztest_c01",
              "adt://dev100/sap/bc/adt/programs/includes/ztest_i01"
            ]
          }
        } as any,
        mockToken
      )

      expect((result as any).invocationMessage).toContain("Activating 2 object(s)")
      const confirmation = (result as any).confirmationMessages
      expect(confirmation.title).toBe("Activate ABAP Objects")
      expect(confirmation.message.value).toContain("2 object(s)")
      expect(confirmation.message.value).toContain("dev100")
      expect(getClient).not.toHaveBeenCalled()
      expect(getOrCreateClient).not.toHaveBeenCalled()
      expect(getOrCreateRoot).not.toHaveBeenCalled()
      expect(AdtObjectActivator.get).not.toHaveBeenCalled()
    })

    test("returns confirmation for get_inactive_objects", () => {
      const result = tool.prepareInvocation!(
        { input: { action: "get_inactive_objects", connectionId: "dev100", regex: "^Z" } } as any,
        mockToken
      )

      const confirmation = (result as any).confirmationMessages
      expect(confirmation.title).toBe("List Inactive ABAP Objects")
      expect(confirmation.message.value).toContain("dev100")
      expect(confirmation.message.value).toContain("^Z")
    })

    test("prepares inactive-object listing without a client or login", () => {
      const result = tool.prepareInvocation!(
        { input: { action: "get_inactive_objects", connectionId: "unknown" } } as any,
        mockToken
      )

      expect((result as any).invocationMessage).toBe("Loading inactive objects from unknown")
      expect(getClient).not.toHaveBeenCalled()
      expect(getOrCreateClient).not.toHaveBeenCalled()
      expect(getOrCreateRoot).not.toHaveBeenCalled()
      expect(AdtObjectActivator.get).not.toHaveBeenCalled()
    })
  })
})
