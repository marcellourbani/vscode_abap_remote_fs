const mocks = vi.hoisted(() => ({
  textDocuments: [] as any[],
  writeFile: vi.fn(),
  verification: undefined as boolean | undefined,
  getSetting: vi.fn((_key: string, fallback: boolean) => mocks.verification ?? fallback),
  getConfiguration: vi.fn(() => ({ get: mocks.getSetting }))
}))

vi.mock("vscode", () => ({
  EventEmitter: vi.fn().mockImplementation(function () {
    return {
      event: "mockEvent",
      fire: vi.fn()
    }
  }),
  QuickPickItemKind: { Separator: -1 },
  workspace: {
    get textDocuments() {
      return mocks.textDocuments
    },
    fs: { writeFile: mocks.writeFile },
    getConfiguration: mocks.getConfiguration
  },
  Uri: {
    parse: vi.fn(function (s: string) {
      return {
        scheme: "adt",
        authority: "conn",
        path: s,
        toString: () => s
      }
    }),
    from: vi.fn(function (parts: { scheme: string; authority: string; path: string }) {
      return {
        ...parts,
        toString: () => `${parts.scheme}://${parts.authority}${parts.path}`
      }
    })
  }
}))

vi.mock("../conections", () => ({
  ADTSCHEME: "adt",
  getOrCreateClient: vi.fn(),
  getRoot: vi.fn(),
  getOrCreateRoot: vi.fn()
}))

vi.mock("abapfs", () => ({
  ReloginError: {
    isReloginError: (error: unknown) => error instanceof Error && error.name === "ReloginError"
  },
  isAbapFile: vi.fn(function (file: any) {
    return !!file?.object
  }),
  isAbapStat: vi.fn(function (file: any) {
    return !!file?.object
  })
}))

vi.mock("../includes", () => ({
  IncludeService: {
    get: vi.fn().mockReturnValue({
      needMain: vi.fn().mockReturnValue(false),
      current: vi.fn().mockReturnValue(null),
      candidates: vi.fn().mockResolvedValue(undefined)
    })
  },
  IncludeProvider: {
    get: vi.fn().mockReturnValue({
      switchIncludeIfMissing: vi.fn().mockResolvedValue(null)
    })
  }
}))

vi.mock("../../lib", () => ({
  isDefined: vi.fn(function (x: any) {
    return x !== undefined && x !== null
  }),
  caughtToString: vi.fn(function (e: any) {
    return `${e?.message || e}`
  }),
  createMutex: function () {
    const pending = new Map<string, Promise<unknown>>()
    return (key: string, cb: () => Promise<unknown>) => {
      const result = (pending.get(key) || Promise.resolve()).then(cb)
      pending.set(
        key,
        result.catch(() => undefined)
      )
      return result
    }
  },
  channel: { appendLine: vi.fn() }
}))

vi.mock("abap-adt-api", () => ({
  isAdtError: vi.fn(),
  isAuthenticationFailure: vi.fn(
    (error: unknown) => error instanceof Error && error.name === "SessionExpired"
  ),
  session_types: { stateful: "stateful" }
}))

vi.mock("../../services/funMessenger", () => ({
  funWindow: {
    showQuickPick: vi.fn(),
    showErrorMessage: vi.fn(),
    showInformationMessage: vi.fn(),
    withProgress: vi.fn()
  }
}))

vi.mock("abapobject", () => ({}))
vi.mock("../../config", () => ({ formatKey: (key: string) => key.toLowerCase() }))

test("shares activation events and serialization across connection-ID case variants", () => {
  expect(AdtObjectActivator.get("EXAMPLE")).toBe(AdtObjectActivator.get("example"))
  expect(getOrCreateClient).not.toHaveBeenCalled()
})

import { AdtObjectActivator } from "./AdtObjectActivator"
import { markMethods } from "./activation/unlistedMethods"
import { getOrCreateClient, getRoot, getOrCreateRoot } from "../conections"
import { IncludeProvider, IncludeService } from "../includes"
import { funWindow } from "../../services/funMessenger"
import type { Mock } from "vitest"

const mockGetClient = getOrCreateClient as Mock
const mockGetRoot = getRoot as Mock
const mockShowQuickPick = funWindow.showQuickPick as unknown as Mock

const programUri = "/sap/bc/adt/programs/programs/ztest"
const includeUri = "/sap/bc/adt/programs/includes/ztest_i01"
const classUri = "/sap/bc/adt/oo/classes/zcl_test"
const success = { success: true, messages: [], inactive: [] }
const failure = (text: string, inactive: any[] = []) => ({
  success: false,
  messages: [{ type: "E", shortText: text, href: "", objDescr: "" }],
  inactive
})

const inactiveObject = {
  "adtcore:name": "ZTEST_I01",
  "adtcore:type": "PROG/I",
  "adtcore:uri": includeUri,
  "adtcore:parentUri": programUri,
  user: "DEVELOPER",
  deleted: false
}

const inactive = (name: string, type: string, uri: string, parentUri: string) => ({
  "adtcore:name": name,
  "adtcore:type": type,
  "adtcore:uri": uri,
  "adtcore:parentUri": parentUri,
  user: "DEVELOPER",
  deleted: false
})

const abapObject = (fields: { name: string; type: string; path: string }, lockObject?: any) => {
  const object: any = {
    ...fields,
    structure: undefined,
    canBeWritten: true,
    read: vi.fn().mockResolvedValue(""),
    loadStructure: vi.fn(async function () {
      object.structure = { metaData: { "adtcore:version": "active" } }
      return object.structure
    })
  }
  object.lockObject = lockObject || object
  return object
}

const vsUri = (path: string) => ({ scheme: "adt", authority: "conn", path }) as any

const pickFirstObject = () =>
  mockShowQuickPick.mockImplementation(async (items: any[]) =>
    items.filter(item => "object" in item).slice(0, 1)
  )

describe("AdtObjectActivator", () => {
  let mockStatelessClient: any
  let mockClient: any
  let mockRoot: any
  let includeService: any

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.textDocuments = []
    mocks.verification = false
    AdtObjectActivator["instances"].clear()

    mockStatelessClient = {
      activate: vi.fn(),
      inactiveObjects: vi.fn().mockResolvedValue([]),
      getObjectSource: vi.fn().mockResolvedValue(""),
      statelessClone: {
        nodeContents: vi.fn().mockResolvedValue({ nodes: [] }),
        login: vi.fn()
      },
      nodeContents: vi.fn().mockResolvedValue({ nodes: [] }),
      httpClient: {
        request: vi.fn().mockResolvedValue({ body: "" })
      }
    }
    mockClient = {
      ...mockStatelessClient,
      statelessClone: mockStatelessClient
    }
    mockGetClient.mockReturnValue(mockClient)
    mockRoot = {
      findByAdtUri: vi.fn().mockResolvedValue(undefined),
      getNode: vi.fn(),
      lockManager: { relogin: vi.fn() },
      service: { invalidateStructCache: vi.fn() }
    }
    mockGetRoot.mockReturnValue(mockRoot)
    vi.mocked(getOrCreateRoot).mockResolvedValue(mockRoot)
    includeService = IncludeService.get("testconn") as any
    includeService.needMain.mockReturnValue(false)
    includeService.current.mockReturnValue(null)
    ;(IncludeProvider.get() as any).switchIncludeIfMissing.mockResolvedValue(null)
    mockShowQuickPick.mockResolvedValue(undefined)
  })

  afterEach(() => {
    if (!mocks.verification) {
      expect(mockStatelessClient.getObjectSource).not.toHaveBeenCalled()
      expect(mocks.writeFile).not.toHaveBeenCalled()
    }
  })

  it("creates an instance via get()", () => {
    const instance = AdtObjectActivator.get("testconn")
    expect(instance).toBeDefined()
    expect(instance).toBeInstanceOf(AdtObjectActivator)
  })

  it.each([false, true])(
    "recovers an expired activation without resending it (batch: %s)",
    async batch => {
      const expired = new Error("Session expired (403)")
      expired.name = "SessionExpired"
      mockClient.activate.mockRejectedValueOnce(expired).mockResolvedValueOnce(success)
      const summary = "Login successful. Please retry the operation."
      const recovered = new Error(summary)
      recovered.name = "ReloginError"
      mockRoot.lockManager.relogin.mockRejectedValueOnce(recovered)
      const activator = AdtObjectActivator.get("testconn")
      const activate = () => {
        if (batch) {
          mockClient.inactiveObjects.mockResolvedValueOnce([{ object: inactiveObject }])
          return activator.activateMultiple(false, [includeUri])
        }
        const object = abapObject({ name: "ZTEST", type: "PROG/P", path: programUri })
        return activator.activate(object, vsUri(programUri), false)
      }

      const result = await activate()
      expect(result).toMatchObject({ ok: false, summary })
      if (batch) expect(result).toMatchObject({ activationStateUnknown: true })
      expect(mockRoot.lockManager.relogin).toHaveBeenCalledOnce()
      expect(mockClient.activate).toHaveBeenCalledOnce()

      expect(await activate()).toMatchObject({ ok: true })
      expect(mockClient.activate).toHaveBeenCalledTimes(2)
      expect(mockRoot.lockManager.relogin).toHaveBeenCalledOnce()
    }
  )

  it("get() returns the same instance for same connId", () => {
    const a = AdtObjectActivator.get("conn1")
    const b = AdtObjectActivator.get("conn1")
    expect(a).toBe(b)
  })

  it("get() returns different instances for different connIds", () => {
    const a = AdtObjectActivator.get("conn1")
    const b = AdtObjectActivator.get("conn2")
    expect(a).not.toBe(b)
  })

  it("onActivate returns an event", () => {
    const instance = AdtObjectActivator.get("conn3")
    expect(instance.onActivate).toBeDefined()
  })

  it("does not initialize a client for event access", () => {
    expect(AdtObjectActivator.get("conn4").onActivate).toBeDefined()
    expect(mockGetClient).not.toHaveBeenCalled()
  })

  it("acquires the current original client for every operation after reconnect", async () => {
    const activator = AdtObjectActivator.get("conn4")
    await activator.getInactiveObjects()
    const replacement = {
      ...mockClient,
      inactiveObjects: vi.fn().mockResolvedValue([])
    }
    mockGetClient.mockResolvedValue(replacement)
    await activator.getInactiveObjects()
    expect(replacement.inactiveObjects).toHaveBeenCalled()
    expect(mockGetClient).toHaveBeenCalledWith("conn4", false)
  })

  describe("inactive objects", () => {
    it("parses object references from the raw XML fallback", async () => {
      mockClient.inactiveObjects.mockResolvedValueOnce([])
      mockClient.httpClient.request.mockResolvedValueOnce({
        body: `<?xml version="1.0" encoding="utf-8"?>
          <adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
            <adtcore:objectReference
              adtcore:uri="/sap/bc/adt/programs/includes/ztest_i01"
              adtcore:type="PROG/I"
              adtcore:name="ZTEST_I01"/>
          </adtcore:objectReferences>`
      })
      const activator = AdtObjectActivator.get("conn5")

      const result = await activator.getInactiveObjects()

      expect(mockClient.httpClient.request).toHaveBeenCalledWith(
        "/sap/bc/adt/activation/inactiveobjects",
        { headers: { Accept: "application/xml" } }
      )
      expect(result).toEqual([
        {
          "adtcore:uri": "/sap/bc/adt/programs/includes/ztest_i01",
          "adtcore:type": "PROG/I",
          "adtcore:name": "ZTEST_I01",
          "adtcore:parentUri": "",
          user: "",
          deleted: false
        }
      ])
    })

    it("does not fall back when the library returns inactive objects", async () => {
      mockClient.inactiveObjects.mockResolvedValueOnce([{ object: inactiveObject }])
      const activator = AdtObjectActivator.get("conn5")

      expect(await activator.getInactiveObjects()).toEqual([inactiveObject])
      expect(mockClient.httpClient.request).not.toHaveBeenCalled()
    })
  })

  describe("activateMultiple", () => {
    it("omits an empty parent URI when activating fallback object references", async () => {
      const inactiveXml = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
        <adtcore:objectReference
          adtcore:uri="/sap/bc/adt/programs/programs/ztest"
          adtcore:type="PROG/P"
          adtcore:name="ZTEST"/>
      </adtcore:objectReferences>`
      mockClient.inactiveObjects.mockResolvedValue([])
      mockClient.httpClient.request
        .mockResolvedValueOnce({ body: inactiveXml })
        .mockResolvedValueOnce({ body: "" })
        .mockResolvedValueOnce({
          body: `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core"/>`
        })
      const activator = AdtObjectActivator.get("conn5")

      const result = await activator.activateMultiple(false, [
        "/sap/bc/adt/programs/programs/ztest"
      ])

      const activationRequest = mockClient.httpClient.request.mock.calls[1]
      expect(activationRequest[0]).toBe("/sap/bc/adt/activation")
      expect(activationRequest[1].body).not.toContain("adtcore:parentUri")
      expect(result.ok).toBe(true)
    })

    it("reuses main-program resolution when activating a fallback include", async () => {
      const mainUri = "/sap/bc/adt/programs/programs/ztest"
      const inactiveXml = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
        <adtcore:objectReference
          adtcore:uri="${includeUri}"
          adtcore:type="PROG/I"
          adtcore:name="ZTEST_I01"/>
      </adtcore:objectReferences>`
      mockClient.inactiveObjects.mockResolvedValue([])
      mockClient.httpClient.request
        .mockResolvedValueOnce({ body: inactiveXml })
        .mockResolvedValueOnce({ body: "" })
        .mockResolvedValueOnce({
          body: `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core"/>`
        })
      const includeObject = { type: "PROG/I" }
      mockRoot.findByAdtUri.mockResolvedValue({
        path: "/$TMP/Source Library/Includes/ZTEST_I01.prog.abap",
        file: { object: includeObject }
      })
      includeService.needMain.mockReturnValue(true)
      includeService.current.mockReturnValue({ "adtcore:uri": mainUri })
      const activator = AdtObjectActivator.get("conn5")

      await activator.activateMultiple(false, [includeUri])

      const activationRequest = mockClient.httpClient.request.mock.calls[1]
      expect(activationRequest[1].body).toContain(
        `${includeUri}?context=${encodeURIComponent(mainUri)}`
      )
    })

    describe("include activated together with its main program", () => {
      const emptyList = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core"/>`
      const mainContext = `${includeUri}?context=${encodeURIComponent(`${programUri}/source/main`)}`

      beforeEach(() => {
        mockClient.inactiveObjects.mockResolvedValue([])
        mockRoot.findByAdtUri.mockResolvedValue({
          path: "/$TMP/Source Library/Includes/ZTEST_I01.prog.abap",
          file: { object: { type: "PROG/I" } }
        })
        includeService.needMain.mockReturnValue(true)
        includeService.current.mockReturnValue({ "adtcore:uri": `${programUri}/source/main` })
      })

      const inactiveXml = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
        <adtcore:objectReference adtcore:uri="${programUri}" adtcore:type="PROG/P" adtcore:name="ZTEST"/>
        <adtcore:objectReference adtcore:uri="${includeUri}" adtcore:type="PROG/I" adtcore:name="ZTEST_I01"/>
      </adtcore:objectReferences>`

      it("keeps the context a never activated program needs", async () => {
        mockClient.httpClient.request
          .mockResolvedValueOnce({ body: inactiveXml })
          .mockResolvedValueOnce({ body: "" })
          .mockResolvedValueOnce({ body: emptyList })
        const activator = AdtObjectActivator.get("conn5")

        const result = await activator.activateMultiple(false, [programUri, includeUri])

        expect(result.ok).toBe(true)
        expect(mockClient.httpClient.request.mock.calls[1][1].body).toContain(mainContext)
        expect(mockClient.httpClient.request).toHaveBeenCalledTimes(3)
      })

      it("retries without context when the active program lacks the new INCLUDE", async () => {
        mockClient.httpClient.request
          .mockResolvedValueOnce({ body: inactiveXml })
          .mockRejectedValueOnce({
            type: "invalidMainProgram",
            message: "Master program ZTEST is invalid for include ZTEST_I01"
          })
          .mockResolvedValueOnce({ body: "" })
          .mockResolvedValueOnce({ body: emptyList })
        const activator = AdtObjectActivator.get("conn5")

        const result = await activator.activateMultiple(false, [programUri, includeUri])

        expect(result.ok).toBe(true)
        expect(mockClient.httpClient.request.mock.calls[1][1].body).toContain(mainContext)
        const retryBody = mockClient.httpClient.request.mock.calls[2][1].body
        expect(retryBody).toContain(`adtcore:uri="${includeUri}"`)
        expect(retryBody).not.toContain("context=")
      })

      it("does not retry when the main program is not part of the batch", async () => {
        const includeOnly = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
          <adtcore:objectReference adtcore:uri="${includeUri}" adtcore:type="PROG/I" adtcore:name="ZTEST_I01"/>
        </adtcore:objectReferences>`
        mockClient.httpClient.request
          .mockResolvedValueOnce({ body: includeOnly })
          .mockRejectedValueOnce({ type: "invalidMainProgram", message: "Master program invalid" })
          .mockResolvedValueOnce({ body: includeOnly })
        const activator = AdtObjectActivator.get("conn5")

        const result = await activator.activateMultiple(false, [includeUri])

        expect(result.ok).toBe(false)
        expect(
          mockClient.httpClient.request.mock.calls.filter(
            (call: unknown[]) => call[0] === "/sap/bc/adt/activation"
          )
        ).toHaveLength(1)
      })
    })

    it("resolves include main programs one at a time", async () => {
      const otherIncludeUri = "/sap/bc/adt/programs/includes/ztest_f01"
      const inactiveXml = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
        <adtcore:objectReference adtcore:uri="${includeUri}" adtcore:type="PROG/I" adtcore:name="ZTEST_I01"/>
        <adtcore:objectReference adtcore:uri="${otherIncludeUri}" adtcore:type="PROG/I" adtcore:name="ZTEST_F01"/>
      </adtcore:objectReferences>`
      mockClient.inactiveObjects.mockResolvedValue([])
      mockClient.httpClient.request
        .mockResolvedValueOnce({ body: inactiveXml })
        .mockResolvedValueOnce({ body: "" })
        .mockResolvedValueOnce({ body: "" })
      mockRoot.findByAdtUri.mockImplementation(async (uri: string) => ({
        path: `/Source Library/${uri.split("/").pop()}`,
        file: { object: { type: "PROG/I" } }
      }))
      includeService.needMain.mockReturnValue(true)
      let running = 0
      let maxRunning = 0
      ;(IncludeProvider.get() as any).switchIncludeIfMissing.mockImplementation(async () => {
        running++
        maxRunning = Math.max(maxRunning, running)
        await new Promise(resolve => setTimeout(resolve, 5))
        running--
        return { "adtcore:uri": programUri, "adtcore:name": "ZTEST" }
      })
      const activator = AdtObjectActivator.get("conn5")

      await activator.activateMultiple(false, [includeUri, otherIncludeUri])

      expect(maxRunning).toBe(1)
      const body = mockClient.httpClient.request.mock.calls[1][1].body
      const context = `?context=${encodeURIComponent(programUri)}`
      expect(body).toContain(`${includeUri}${context}`)
      expect(body).toContain(`${otherIncludeUri}${context}`)
    })

    it("preserves activation failure messages from the raw XML response", async () => {
      const inactiveXml = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
        <adtcore:objectReference
          adtcore:uri="/sap/bc/adt/programs/programs/ztest"
          adtcore:type="PROG/P"
          adtcore:name="ZTEST"/>
      </adtcore:objectReferences>`
      mockClient.inactiveObjects.mockResolvedValue([])
      mockClient.httpClient.request
        .mockResolvedValueOnce({ body: inactiveXml })
        .mockResolvedValueOnce({
          body: `<chkl:messages xmlns:chkl="http://www.sap.com/adt/checkresults">
            <msg type="E" objDescr="Program ZTEST">
              <shortText><txt>Dependent include is inactive</txt></shortText>
            </msg>
          </chkl:messages>`
        })
        .mockResolvedValueOnce({ body: inactiveXml })
      const activator = AdtObjectActivator.get("conn5")

      const result = await activator.activateMultiple(false, [
        "/sap/bc/adt/programs/programs/ztest"
      ])

      expect(result.ok).toBe(false)
      expect(result.summary).toContain("Dependent include is inactive")
      expect(result.stillInactiveObjects).toHaveLength(1)
    })

    it("treats objects SAP wants activated together as a failure", async () => {
      const inactiveXml = `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">
        <adtcore:objectReference adtcore:uri="${programUri}" adtcore:type="PROG/P" adtcore:name="ZTEST"/>
      </adtcore:objectReferences>`
      mockClient.inactiveObjects.mockResolvedValue([])
      mockClient.httpClient.request
        .mockResolvedValueOnce({ body: inactiveXml })
        .mockResolvedValueOnce({
          body: `<ioc:inactiveObjects xmlns:ioc="http://www.sap.com/abapxml/inactiveCtsObjects">
            <ioc:entry>
              <ioc:object ioc:user="DEVELOPER" ioc:deleted="false">
                <ioc:ref adtcore:uri="${includeUri}" adtcore:type="PROG/I" adtcore:name="ZTEST_I01" adtcore:parentUri=""/>
              </ioc:object>
            </ioc:entry>
          </ioc:inactiveObjects>`
        })
        .mockResolvedValueOnce({ body: inactiveXml })
      const activator = AdtObjectActivator.get("conn5")

      const result = await activator.activateMultiple(false, [programUri])

      expect(result.ok).toBe(false)
      expect(result.summary).toContain("must be activated together")
      expect(result.summary).toContain("ZTEST_I01")
    })

    it("activates selected inactive objects in one request and verifies them", async () => {
      const relatedInclude = {
        ...inactiveObject,
        "adtcore:name": "ZTEST_C01",
        "adtcore:uri": "/sap/bc/adt/programs/includes/ztest_c01"
      }
      mockClient.inactiveObjects
        .mockResolvedValueOnce([{ object: inactiveObject }, { object: relatedInclude }])
        .mockResolvedValueOnce([])
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn5")

      const result = await activator.activateMultiple(false, [
        inactiveObject["adtcore:uri"],
        relatedInclude["adtcore:uri"]
      ])

      expect(mockClient.activate).toHaveBeenCalledTimes(1)
      expect(mockClient.activate).toHaveBeenCalledWith([inactiveObject, relatedInclude])
      expect(result.ok).toBe(true)
      expect(result.selectedCount).toBe(2)
      expect(result.stillInactiveObjects).toEqual([])
      expect(activator["emitter"].fire).toHaveBeenCalledWith({
        connectionId: "conn5",
        objects: [inactiveObject, relatedInclude]
      })
      expect(mockRoot.service.invalidateStructCache).toHaveBeenCalledWith(includeUri)
    })

    describe("related objects left inactive", () => {
      const main = inactive("ZTEST", "PROG/P", programUri, "/sap/bc/adt/packages/ztmp")
      const otherIncludeUri = "/sap/bc/adt/programs/includes/ztest_c01"
      const otherInclude = inactive("ZTEST_C01", "PROG/I", otherIncludeUri, programUri)
      const includeNodes = {
        nodes: [
          { OBJECT_TYPE: "PROG/I", OBJECT_NAME: "ZTEST_I01", OBJECT_URI: includeUri },
          { OBJECT_TYPE: "PROG/I", OBJECT_NAME: "ZTEST_C01", OBJECT_URI: otherIncludeUri }
        ]
      }

      it("reports inactive includes of a submitted program", async () => {
        mockClient.inactiveObjects
          .mockResolvedValueOnce([{ object: main }, { object: inactiveObject }])
          .mockResolvedValueOnce([{ object: inactiveObject }])
        mockClient.activate.mockResolvedValue(success)
        mockStatelessClient.nodeContents.mockResolvedValue(includeNodes)
        const activator = AdtObjectActivator.get("conn6")

        const result = await activator.activateMultiple(false, [programUri])

        expect(mockClient.activate).toHaveBeenCalledWith([main])
        expect(result.ok).toBe(true)
        expect(result.stillInactiveObjects).toEqual([])
        expect(result.relatedStillInactive).toEqual([inactiveObject])
        expect(result.summary).toContain("ZTEST_I01")
      })

      it("reports the main program and sibling includes of a submitted include", async () => {
        mockClient.inactiveObjects
          .mockResolvedValueOnce([
            { object: main },
            { object: inactiveObject },
            { object: otherInclude }
          ])
          .mockResolvedValueOnce([{ object: main }, { object: otherInclude }])
        mockClient.activate.mockResolvedValue(success)
        mockStatelessClient.nodeContents.mockResolvedValue(includeNodes)
        mockRoot.findByAdtUri.mockResolvedValue({
          path: "/$TMP/Source Library/Includes/ZTEST_I01.prog.abap",
          file: { object: { type: "PROG/I" } }
        })
        includeService.current.mockReturnValue({
          "adtcore:uri": programUri,
          "adtcore:name": "ZTEST"
        })
        const activator = AdtObjectActivator.get("conn6")

        const result = await activator.activateMultiple(false, [includeUri])

        expect(result.ok).toBe(true)
        expect(result.relatedStillInactive).toEqual([main, otherInclude])
        expect(IncludeProvider.get().switchIncludeIfMissing).not.toHaveBeenCalled()
      })

      it("finds the main program of an include without prompting", async () => {
        mockClient.inactiveObjects
          .mockResolvedValueOnce([{ object: main }, { object: inactiveObject }])
          .mockResolvedValueOnce([{ object: main }])
        mockClient.activate.mockResolvedValue(success)
        mockRoot.findByAdtUri.mockResolvedValue({
          path: "/$TMP/Source Library/Includes/ZTEST_I01.prog.abap",
          file: { object: { type: "PROG/I" } }
        })
        includeService.candidates.mockResolvedValue([
          { "adtcore:uri": programUri, "adtcore:name": "ZTEST" }
        ])
        const activator = AdtObjectActivator.get("conn6")

        const result = await activator.activateMultiple(false, [includeUri])

        expect(result.relatedStillInactive).toEqual([main])
        expect(IncludeProvider.get().switchIncludeIfMissing).not.toHaveBeenCalled()
      })

      it("skips the lookup when nothing else is inactive", async () => {
        mockClient.inactiveObjects
          .mockResolvedValueOnce([{ object: main }])
          .mockResolvedValueOnce([])
        mockClient.activate.mockResolvedValue(success)
        const activator = AdtObjectActivator.get("conn6")

        const result = await activator.activateMultiple(false, [programUri])

        expect(result.ok).toBe(true)
        expect(result.relatedStillInactive).toEqual([])
        expect(result.summary).toBeUndefined()
        expect(mockStatelessClient.nodeContents).not.toHaveBeenCalled()
      })

      it("does not report unrelated inactive objects", async () => {
        const unrelated = inactive("ZOTHER", "PROG/P", "/sap/bc/adt/programs/programs/zother", "")
        mockClient.inactiveObjects
          .mockResolvedValueOnce([{ object: main }, { object: unrelated }])
          .mockResolvedValueOnce([{ object: unrelated }])
        mockClient.activate.mockResolvedValue(success)
        const activator = AdtObjectActivator.get("conn6")

        const result = await activator.activateMultiple(false, [programUri])

        expect(result.relatedStillInactive).toEqual([])
        expect(mockStatelessClient.nodeContents).not.toHaveBeenCalled()
      })
    })

    it("matches requested source URLs to their inactive object", async () => {
      mockClient.inactiveObjects
        .mockResolvedValueOnce([{ object: inactiveObject }])
        .mockResolvedValueOnce([])
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn5")

      const result = await activator.activateMultiple(false, [`${includeUri}/source/main`])

      expect(mockClient.activate).toHaveBeenCalledWith([inactiveObject])
      expect(result.ok).toBe(true)
      expect(result.notInactiveUris).toEqual([])
    })

    it("reloads open editors of activated objects", async () => {
      const editorObject = abapObject({ name: "ZTEST_I01", type: "PROG/I", path: includeUri })
      mocks.textDocuments = [{ uri: vsUri("/Source Library/ZTEST_I01.prog.abap") }]
      mockRoot.getNode.mockReturnValue({ object: editorObject })
      mockClient.inactiveObjects
        .mockResolvedValueOnce([{ object: inactiveObject }])
        .mockResolvedValueOnce([])
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")

      await activator.activateMultiple(false, [includeUri])

      expect(editorObject.loadStructure).toHaveBeenCalledWith(true)
    })

    it("reports requested objects that remain inactive after activation", async () => {
      mockClient.inactiveObjects.mockResolvedValue([{ object: inactiveObject }])
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn6")

      const result = await activator.activateMultiple(false, [inactiveObject["adtcore:uri"]])

      expect(result.ok).toBe(false)
      expect(result.summary).toContain("still inactive")
      expect(result.stillInactiveObjects).toEqual([inactiveObject])
      expect(activator["emitter"].fire).not.toHaveBeenCalled()
    })

    it("verifies remaining inactive objects after an activation exception", async () => {
      mockClient.inactiveObjects.mockResolvedValue([{ object: inactiveObject }])
      mockClient.activate.mockRejectedValue(new Error("Activation request failed"))
      const activator = AdtObjectActivator.get("conn7")

      const result = await activator.activateMultiple(false, [inactiveObject["adtcore:uri"]])

      expect(result.ok).toBe(false)
      expect(result.summary).toBe("Activation request failed")
      expect(result.stillInactiveObjects).toEqual([inactiveObject])
    })

    it("does not activate URLs that are not currently inactive", async () => {
      const activator = AdtObjectActivator.get("conn8")

      const result = await activator.activateMultiple(false, [
        "/sap/bc/adt/programs/includes/zactive"
      ])

      expect(mockClient.activate).not.toHaveBeenCalled()
      expect(result.ok).toBe(false)
      expect(result.notInactiveUris).toEqual(["/sap/bc/adt/programs/includes/zactive"])
    })

    it("reports success without a request when nothing is inactive", async () => {
      const activator = AdtObjectActivator.get("conn8")

      const result = await activator.activateMultiple(true)

      expect(result).toMatchObject({ ok: true, availableCount: 0, selectedCount: 0 })
      expect(mockShowQuickPick).not.toHaveBeenCalled()
      expect(mockClient.activate).not.toHaveBeenCalled()
    })

    it("lets the user pick objects grouped by transport", async () => {
      mockClient.inactiveObjects
        .mockResolvedValueOnce([
          {
            object: inactiveObject,
            transport: inactive("DEVK900002", "/RQ", "/cts/DEVK900002", "/cts/DEVK900001")
          }
        ])
        .mockResolvedValueOnce([])
      mockClient.activate.mockResolvedValue(success)
      pickFirstObject()
      const activator = AdtObjectActivator.get("conn8")

      const result = await activator.activateMultiple(true)

      const items = mockShowQuickPick.mock.calls[0][0]
      expect(items[0]).toMatchObject({ kind: -1, label: "DEVK900001 / DEVK900002" })
      expect(items[1]).toMatchObject({ label: "  ZTEST_I01", object: inactiveObject })
      expect(mockClient.activate).toHaveBeenCalledWith([inactiveObject])
      expect(result.ok).toBe(true)
    })

    it("reports a cancelled selection", async () => {
      mockClient.inactiveObjects.mockResolvedValue([{ object: inactiveObject }])
      const activator = AdtObjectActivator.get("conn8")

      const result = await activator.activateMultiple(true)

      expect(result).toMatchObject({ ok: false, cancelled: true })
      expect(mockClient.activate).not.toHaveBeenCalled()
    })

    it("serializes concurrent activation requests of a connection", async () => {
      mockClient.inactiveObjects.mockResolvedValue([{ object: inactiveObject }])
      let release = () => {}
      mockClient.activate
        .mockImplementationOnce(() => new Promise(resolve => (release = () => resolve(success))))
        .mockResolvedValueOnce(success)
      const activator = AdtObjectActivator.get("conn9")

      const first = activator.activateMultiple(false, [includeUri])
      const second = activator.activateMultiple(false, [includeUri])
      await vi.waitFor(() => expect(mockClient.activate).toHaveBeenCalledTimes(1))
      await new Promise(resolve => setTimeout(resolve, 10))
      expect(mockClient.activate).toHaveBeenCalledTimes(1)

      release()
      await Promise.all([first, second])
      expect(mockClient.activate).toHaveBeenCalledTimes(2)
    })
  })

  describe("activate", () => {
    it("activates an include by name with its main program context", async () => {
      const include = abapObject({ name: "ZTEST_I01", type: "PROG/I", path: includeUri })
      includeService.needMain.mockReturnValue(true)
      includeService.current.mockReturnValue({ "adtcore:uri": programUri, "adtcore:name": "ZTEST" })
      mockClient.inactiveObjects.mockResolvedValue([{ object: inactiveObject }])
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")
      const uri = vsUri("/Source Library/ZTEST_I01.prog.abap")

      const result = await activator.activate(include, uri)

      expect(result).toEqual({ ok: true })
      expect(mockClient.activate).toHaveBeenCalledWith("ZTEST_I01", includeUri, programUri, true)
      expect(mockStatelessClient.nodeContents).not.toHaveBeenCalled()
      expect(include.loadStructure).toHaveBeenCalledWith(true)
      expect(activator["emitter"].fire).toHaveBeenCalledWith(
        expect.objectContaining({
          connectionId: "conn",
          object: include,
          uri,
          mainProg: programUri,
          objects: [expect.objectContaining({ "adtcore:uri": includeUri })]
        })
      )
    })

    it("activates the inactive parts of the main program together without asking", async () => {
      const otherIncludeUri = "/sap/bc/adt/programs/includes/ztest_f01"
      const main = inactive("ZTEST", "PROG/P", programUri, "/sap/bc/adt/packages/ztmp")
      const otherInclude = inactive("ZTEST_F01", "PROG/I", otherIncludeUri, programUri)
      const include = abapObject({ name: "ZTEST_I01", type: "PROG/I", path: includeUri })
      includeService.needMain.mockReturnValue(true)
      includeService.current.mockReturnValue({ "adtcore:uri": programUri, "adtcore:name": "ZTEST" })
      mockClient.inactiveObjects.mockResolvedValue([
        { object: otherInclude },
        { object: inactiveObject },
        { object: main }
      ])
      mockStatelessClient.nodeContents.mockResolvedValue({
        nodes: [
          { OBJECT_TYPE: "PROG/I", OBJECT_NAME: "ZTEST_F01", OBJECT_URI: otherIncludeUri },
          { OBJECT_TYPE: "PROG/I", OBJECT_NAME: "ZTEST_I01", OBJECT_URI: includeUri }
        ]
      })
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(include, vsUri("/ZTEST_I01"))

      expect(result.ok).toBe(true)
      expect(mockStatelessClient.nodeContents).toHaveBeenCalledWith(
        "PROG/P",
        "ZTEST",
        undefined,
        undefined,
        true
      )
      expect(mockShowQuickPick).not.toHaveBeenCalled()
      expect(mockClient.activate).toHaveBeenCalledTimes(1)
      expect(mockClient.activate).toHaveBeenCalledWith([main, inactiveObject, otherInclude])
    })

    it("activates a program with its inactive includes", async () => {
      const main = inactive("ZTEST", "PROG/P", programUri, "/sap/bc/adt/packages/ztmp")
      const program = abapObject({ name: "ZTEST", type: "PROG/P", path: programUri })
      mockClient.inactiveObjects.mockResolvedValue([{ object: main }, { object: inactiveObject }])
      mockStatelessClient.nodeContents.mockResolvedValue({
        nodes: [
          {
            OBJECT_TYPE: "PROG/I",
            OBJECT_NAME: "ZTEST_I01",
            OBJECT_URI: `${includeUri}/source/main?context=${encodeURIComponent(programUri)}`
          }
        ]
      })
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(program, vsUri("/ZTEST"))

      expect(result.ok).toBe(true)
      expect(mockClient.activate).toHaveBeenCalledWith([main, inactiveObject])
    })

    it("asks which class parts to activate only after the silent attempt fails", async () => {
      const testclasses = inactive(
        "ZCL_TEST",
        "CLAS/I",
        `${classUri}/includes/testclasses`,
        classUri
      )
      const implementations = inactive(
        "ZCL_TEST",
        "CLAS/I",
        `${classUri}/includes/implementations`,
        classUri
      )
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      const classInclude = abapObject(
        { name: "ZCL_TEST.testclasses", type: "CLAS/I", path: testclasses["adtcore:uri"] },
        clas
      )
      mockClient.inactiveObjects.mockResolvedValue([
        { object: testclasses },
        { object: implementations }
      ])
      mockClient.activate
        .mockResolvedValueOnce(failure("Method FOO is unknown"))
        .mockResolvedValueOnce(success)
      pickFirstObject()
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(classInclude, vsUri("/ZCL_TEST.testclasses"))

      expect(result.ok).toBe(true)
      expect(mockClient.activate).toHaveBeenNthCalledWith(1, [testclasses, implementations])
      expect(mockShowQuickPick).toHaveBeenCalledTimes(1)
      expect(mockClient.activate).toHaveBeenNthCalledWith(2, [testclasses])
      expect(clas.loadStructure).toHaveBeenCalledWith(true)
    })

    it("does not open dialogs when not interactive", async () => {
      const testclasses = inactive(
        "ZCL_TEST",
        "CLAS/I",
        `${classUri}/includes/testclasses`,
        classUri
      )
      const implementations = inactive(
        "ZCL_TEST",
        "CLAS/I",
        `${classUri}/includes/implementations`,
        classUri
      )
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      const classInclude = abapObject(
        { name: "ZCL_TEST.testclasses", type: "CLAS/I", path: testclasses["adtcore:uri"] },
        clas
      )
      mockClient.inactiveObjects.mockResolvedValue([
        { object: testclasses },
        { object: implementations }
      ])
      mockClient.activate.mockResolvedValue(failure("Method FOO is unknown"))
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(classInclude, vsUri("/ZCL_TEST.testclasses"), false)

      expect(mockShowQuickPick).not.toHaveBeenCalled()
      expect(mockClient.activate).toHaveBeenCalledTimes(2)
      expect(result.ok).toBe(false)
      expect(result.summary).toContain("Method FOO is unknown")
    })

    it("reports a cancelled dialog as cancelled rather than failed", async () => {
      const testclasses = inactive(
        "ZCL_TEST",
        "CLAS/I",
        `${classUri}/includes/testclasses`,
        classUri
      )
      const implementations = inactive(
        "ZCL_TEST",
        "CLAS/I",
        `${classUri}/includes/implementations`,
        classUri
      )
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      const classInclude = abapObject(
        { name: "ZCL_TEST.testclasses", type: "CLAS/I", path: testclasses["adtcore:uri"] },
        clas
      )
      mockClient.inactiveObjects.mockResolvedValue([
        { object: testclasses },
        { object: implementations }
      ])
      mockClient.activate.mockResolvedValue(failure("Method FOO is unknown"))
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(classInclude, vsUri("/ZCL_TEST.testclasses"))

      expect(result).toMatchObject({ ok: false, cancelled: true })
      expect(mockClient.activate).toHaveBeenCalledTimes(1)
      expect(activator["emitter"].fire).not.toHaveBeenCalled()
    })

    it("activates the objects SAP asks for when the object alone fails", async () => {
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      const dependency = inactive("ZIF_TEST", "INTF/OI", "/sap/bc/adt/oo/interfaces/zif_test", "/p")
      const self = inactive("ZCL_TEST", "CLAS/OC", classUri, "/p")
      mockClient.activate
        .mockResolvedValueOnce({
          success: false,
          messages: [],
          inactive: [{ object: self }, { object: dependency }]
        })
        .mockResolvedValueOnce(success)
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(clas, vsUri("/ZCL_TEST"))

      expect(result.ok).toBe(true)
      expect(mockClient.activate).toHaveBeenNthCalledWith(1, "ZCL_TEST", classUri, undefined, true)
      expect(mockClient.activate).toHaveBeenNthCalledWith(2, [self, dependency])
      expect(mockShowQuickPick).not.toHaveBeenCalled()
    })

    it("still activates by name when verification is off and the inactive list cannot be read", async () => {
      mocks.verification = false
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      mockClient.inactiveObjects.mockRejectedValue(new Error("list failed"))
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(clas, vsUri("/ZCL_TEST"))

      expect(result.ok).toBe(true)
      expect(mockClient.activate).toHaveBeenCalledWith("ZCL_TEST", classUri, undefined, true)
    })

    it("does not report a failure when reloading the structure fails and verification is off", async () => {
      mocks.verification = false
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      clas.loadStructure.mockRejectedValue(new Error("network down"))
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(clas, vsUri("/ZCL_TEST"))

      expect(result).toEqual({ ok: true })
      expect(activator["emitter"].fire).toHaveBeenCalled()
    })

    it("does not emit success when opted-in post-activation state verification fails", async () => {
      mocks.verification = true
      const object = abapObject({ name: "ZTEST", type: "PROG/P", path: programUri })
      mockClient.inactiveObjects.mockRejectedValue(new Error("inactive list failed"))
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")
      const result = await activator.activate(object, vsUri("/ZTEST"))
      expect(result.ok).toBe(false)
      expect(result.summary).toContain("Could not verify the active state")
      expect(activator["emitter"].fire).not.toHaveBeenCalled()
    })

    it("reloads again when the reload returned a stale inactive structure", async () => {
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      clas.loadStructure.mockImplementationOnce(async () => {
        clas.structure = { metaData: { "adtcore:version": "inactive" } }
        return clas.structure
      })
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")

      await activator.activate(clas, vsUri("/ZCL_TEST"))

      expect(clas.loadStructure).toHaveBeenCalledTimes(2)
      expect(clas.structure.metaData["adtcore:version"]).toBe("active")
    })

    it("reports an object that is still inactive after SAP reported success when opted in", async () => {
      mocks.verification = true
      const program = abapObject({ name: "ZTEST", type: "PROG/P", path: programUri })
      mockClient.inactiveObjects.mockResolvedValue([{ object: { "adtcore:uri": programUri } }])
      mockClient.activate.mockResolvedValue(success)
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(program, vsUri("/ZTEST"))

      expect(result.ok).toBe(false)
      expect(result.summary).toContain("ZTEST is still inactive")
      expect(activator["emitter"].fire).not.toHaveBeenCalled()
    })

    describe.each([false, undefined])("normal activation with setting %s", setting => {
      beforeEach(() => {
        mocks.verification = setting
      })

      it.each(["PROG/P", "PROG/I", "CLAS/OC", "CLAS/I"])(
        "does not read or modify source for %s, even when source access would fail",
        type => {
          // Make any accidental verification read fail loudly, not just return harmless text.
          mockStatelessClient.getObjectSource.mockRejectedValue(new Error("must not read source"))
          const object = abapObject({ name: "ZTEST", type, path: programUri })
          object.read.mockRejectedValue(new Error("must not compare editor"))
          object.loadStructure.mockImplementation(async () => {
            object.structure = { metaData: { "adtcore:version": "inactive" } }
          })
          mockClient.activate.mockResolvedValue(success)
          const activator = AdtObjectActivator.get("conn")
          return activator
            .activate(object, vsUri("/ZTEST"), true, "different editor text")
            .then(result => {
              expect(result).toEqual({ ok: true })
              expect(object.read).not.toHaveBeenCalled()
              expect(mockClient.activate).toHaveBeenCalledExactlyOnceWith(
                "ZTEST",
                programUri,
                undefined,
                true
              )
              expect(activator["emitter"].fire).toHaveBeenCalledExactlyOnceWith({
                connectionId: "conn",
                objects: [
                  {
                    "adtcore:uri": programUri,
                    "adtcore:type": type,
                    "adtcore:name": "ZTEST",
                    "adtcore:parentUri": ""
                  }
                ],
                object,
                uri: vsUri("/ZTEST"),
                mainProg: undefined
              })
              expect(mocks.getConfiguration).toHaveBeenCalledExactlyOnceWith("abapfs")
              expect(mocks.getSetting).toHaveBeenCalledExactlyOnceWith(
                "activation.experimentalVerification",
                false
              )
            })
        }
      )

      it("preserves activation failures and never emits success", async () => {
        const object = abapObject({ name: "ZTEST", type: "PROG/P", path: programUri })
        mockClient.activate.mockResolvedValue(failure("Syntax error"))
        const activator = AdtObjectActivator.get("conn")
        const result = await activator.activate(object, vsUri("/ZTEST"), false, "editor")
        expect(result.ok).toBe(false)
        expect(result.summary).toContain("Syntax error")
        expect(activator["emitter"].fire).not.toHaveBeenCalled()
        expect(object.read).not.toHaveBeenCalled()
      })
    })

    describe("editor source check", () => {
      beforeEach(() => {
        mocks.verification = true
      })
      const editorProgram = () => {
        const program = abapObject({ name: "ZTEST", type: "PROG/P", path: programUri })
        mockClient.activate.mockResolvedValue(success)
        return program
      }

      it("does not activate when the SAP source differs from the editor", async () => {
        const program = editorProgram()
        program.read.mockResolvedValue("REPORT ztest.\nWRITE 'old'.")
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(
          program,
          vsUri("/ZTEST"),
          true,
          "REPORT ztest.\nWRITE 'new'."
        )

        expect(result.ok).toBe(false)
        expect(result.summary).toContain("doesn't match the expected saved source")
        expect(program.loadStructure).toHaveBeenCalledWith(true)
        expect(mockClient.activate).not.toHaveBeenCalled()
      })

      it("ignores line endings and trailing blanks", async () => {
        const program = editorProgram()
        program.read.mockResolvedValue("REPORT ztest.\nWRITE 'x'.\n")
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(
          program,
          vsUri("/ZTEST"),
          true,
          "REPORT ztest.  \r\nWRITE 'x'.\r\n\r\n"
        )

        expect(result).toEqual({ ok: true })
        expect(mockClient.activate).toHaveBeenCalled()
      })

      it("refuses activation when the opted-in source check cannot read SAP", async () => {
        const program = editorProgram()
        program.read.mockRejectedValue(new Error("network down"))
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(program, vsUri("/ZTEST"), true, "REPORT ztest.")

        expect(result.ok).toBe(false)
        expect(mockClient.activate).not.toHaveBeenCalled()
      })

      it("skips objects that have no editable source", async () => {
        const program = editorProgram()
        program.canBeWritten = false
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(program, vsUri("/ZTEST"), true, "anything")

        expect(result).toEqual({ ok: true })
        expect(program.read).not.toHaveBeenCalled()
      })
    })

    describe("changed methods missing from the inactive list", () => {
      const classSource = (m1: string) =>
        `CLASS zcl_test IMPLEMENTATION.\n  METHOD m1.\n    rv = '${m1}'.\n  ENDMETHOD.\nENDCLASS.`
      const listedM1 = inactive(
        "ZCL_TEST                      M1",
        "CLAS/OM/public",
        `${classUri}/source/main#type=CLAS%2FOM;name=M1`,
        classUri
      )
      const mainInclude = () => {
        const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
        const main = abapObject(
          { name: "ZCL_TEST.main", type: "CLAS/I", path: `${classUri}/source/main` },
          clas
        )
        main.techName = "main"
        return main
      }
      const sapSources = (active: string, inactiveSource: string) =>
        mockStatelessClient.getObjectSource.mockImplementation(
          async (_path: string, options?: { version?: string }) =>
            options?.version === "active" ? active : inactiveSource
        )

      beforeEach(() => {
        mocks.verification = true
        mockClient.activate.mockResolvedValue(success)
        sapSources(classSource("v3"), classSource("v4"))
      })

      /** SAP lists M1 once two saves rewrote it, and an activation clears the list */
      const simulateSap = ({ listsAfterSaving = true, activationClears = true } = {}) => {
        const sap = {
          listed: false,
          saves: 0,
          active: classSource("v3"),
          inactive: classSource("v4")
        }
        mockStatelessClient.getObjectSource.mockImplementation(
          async (_path: string, options: { version: string }) =>
            options.version === "active" ? sap.active : sap.inactive
        )
        mocks.writeFile.mockImplementation(async (_uri: unknown, content: Buffer) => {
          sap.inactive = content.toString()
          sap.saves++
          if (listsAfterSaving && sap.saves === 2) sap.listed = true
        })
        mockClient.activate.mockImplementation(async () => {
          if (sap.listed) sap.active = sap.inactive
          if (activationClears) sap.listed = false
          return success
        })
        mockClient.inactiveObjects.mockImplementation(async () =>
          sap.listed ? [{ object: listedM1 }] : []
        )
        return sap
      }

      it("lists the method again after activating, then activates it", async () => {
        simulateSap()
        const activator = AdtObjectActivator.get("conn")
        const uri = vsUri("/ZCL_TEST.clas.abap")

        const result = await activator.activate(mainInclude(), uri)

        expect(result).toEqual({ ok: true })
        expect(activator["emitter"].fire).toHaveBeenCalledTimes(1)
        expect(mockClient.activate).toHaveBeenCalledTimes(2)
        expect(mocks.writeFile.mock.calls).toEqual([
          [uri, Buffer.from(markMethods(classSource("v4"), ["M1"]))],
          [uri, Buffer.from(classSource("v4"))]
        ])
      })

      it("never writes recovery source after the first activation fails", async () => {
        simulateSap()
        mockClient.activate.mockResolvedValue(failure("Syntax error"))
        const activator = AdtObjectActivator.get("conn")
        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"), false)
        expect(result.ok).toBe(false)
        expect(mocks.writeFile).not.toHaveBeenCalled()
        expect(activator["emitter"].fire).not.toHaveBeenCalled()
      })

      it("never reports success when the second activation fails", async () => {
        simulateSap()
        mockClient.activate
          .mockResolvedValueOnce(success)
          .mockResolvedValue(failure("Syntax error"))
        const activator = AdtObjectActivator.get("conn")
        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"), false)
        expect(result.ok).toBe(false)
        expect(mocks.writeFile).toHaveBeenCalledTimes(2)
        expect(activator["emitter"].fire).not.toHaveBeenCalled()
      })

      it("does not reactivate when restoring original source throws", async () => {
        simulateSap()
        const save = mocks.writeFile.getMockImplementation()!
        mocks.writeFile
          .mockImplementationOnce(save)
          .mockRejectedValueOnce(new Error("restore failed"))
        const activator = AdtObjectActivator.get("conn")
        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))
        expect(result.ok).toBe(false)
        expect(mockClient.activate).toHaveBeenCalledTimes(1)
        expect(activator["emitter"].fire).not.toHaveBeenCalled()
      })

      it.each([1, 2])("detects a silently cancelled recovery save at stage %s", async stage => {
        vi.useFakeTimers()
        try {
          simulateSap()
          const save = mocks.writeFile.getMockImplementation()!
          let writes = 0
          mocks.writeFile.mockImplementation(async (...args) => {
            writes++
            if (writes !== stage) await save(...args)
          })
          const activator = AdtObjectActivator.get("conn")
          const pending = activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))
          await vi.runAllTimersAsync()
          const result = await pending
          expect(result.ok).toBe(false)
          expect(mocks.writeFile).toHaveBeenCalledTimes(stage)
          expect(mockClient.activate).toHaveBeenCalledTimes(1)
          expect(activator["emitter"].fire).not.toHaveBeenCalled()
        } finally {
          vi.useRealTimers()
        }
      })

      it("stops without writes when source changes after the first activation", async () => {
        const sap = simulateSap()
        mockClient.activate.mockImplementation(async () => {
          sap.inactive = classSource("concurrent edit")
          return success
        })
        const activator = AdtObjectActivator.get("conn")
        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))
        expect(result.ok).toBe(false)
        expect(result.summary).toContain("changed during activation")
        expect(mocks.writeFile).not.toHaveBeenCalled()
        expect(activator["emitter"].fire).not.toHaveBeenCalled()
      })

      it("checks the recovered active source rather than trusting an empty inactive list", async () => {
        const sap = simulateSap()
        mockClient.activate.mockImplementation(async () => {
          sap.listed = false
          return success
        })
        const activator = AdtObjectActivator.get("conn")
        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))
        expect(result.ok).toBe(false)
        expect(activator["emitter"].fire).not.toHaveBeenCalled()
      })

      it("skips all experimental checks and recovery when disabled", async () => {
        mocks.verification = false
        const main = mainInclude()
        main.read.mockResolvedValue("different source")
        main.lockObject.loadStructure.mockImplementation(async () => {
          main.lockObject.structure = { metaData: { "adtcore:version": "inactive" } }
        })
        const activator = AdtObjectActivator.get("conn")
        const result = await activator.activate(main, vsUri("/ZCL_TEST.clas.abap"), true, "editor")
        expect(result).toEqual({ ok: true })
        expect(main.read).not.toHaveBeenCalled()
        expect(mockStatelessClient.getObjectSource).not.toHaveBeenCalled()
        expect(mocks.writeFile).not.toHaveBeenCalled()
        expect(mocks.getConfiguration).toHaveBeenCalledWith("abapfs")
      })

      it("fails when saving again does not list the method", async () => {
        simulateSap({ listsAfterSaving: false })
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))

        expect(result.ok).toBe(false)
        expect(result.summary).toContain("saving again did not list it")
        expect(mockClient.activate).toHaveBeenCalledTimes(1)
      })

      it("fails when the method is still listed after the second activation", async () => {
        simulateSap({ activationClears: false })
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))

        expect(result.ok).toBe(false)
        expect(result.summary).toContain("M1 of ZCL_TEST")
      })

      it("does not blindly overwrite source when saving the marked one fails", async () => {
        simulateSap()
        mocks.writeFile.mockRejectedValueOnce(new Error("locked"))
        const activator = AdtObjectActivator.get("conn")
        const uri = vsUri("/ZCL_TEST.clas.abap")

        const result = await activator.activate(mainInclude(), uri)

        expect(result.ok).toBe(false)
        expect(mocks.writeFile).toHaveBeenCalledTimes(1)
      })

      it("does not save other class includes, it only reports the method", async () => {
        const main = mainInclude()
        const testclasses = abapObject(
          {
            name: "ZCL_TEST.testclasses",
            type: "CLAS/I",
            path: `${classUri}/includes/testclasses`
          },
          main.lockObject
        )
        testclasses.techName = "testclasses"
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(testclasses, vsUri("/ZCL_TEST.testclasses.abap"))

        expect(result.ok).toBe(false)
        expect(mocks.writeFile).not.toHaveBeenCalled()
        expect(mockClient.activate).not.toHaveBeenCalled()
      })

      it("activates as usual when every changed method is listed", async () => {
        mockClient.inactiveObjects
          .mockResolvedValueOnce([{ object: listedM1 }])
          .mockResolvedValueOnce([{ object: listedM1 }])
          .mockResolvedValue([])
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))

        expect(result).toEqual({ ok: true })
        expect(mocks.writeFile).not.toHaveBeenCalled()
      })

      it("refuses activation when opted-in method verification cannot read SAP", async () => {
        mockStatelessClient.getObjectSource.mockRejectedValue(new Error("network down"))
        const activator = AdtObjectActivator.get("conn")

        const result = await activator.activate(mainInclude(), vsUri("/ZCL_TEST.clas.abap"))

        expect(result.ok).toBe(false)
        expect(mockClient.activate).not.toHaveBeenCalled()
      })

      it("does not read class sources for programs", async () => {
        const program = abapObject({ name: "ZTEST", type: "PROG/P", path: programUri })
        const activator = AdtObjectActivator.get("conn")

        await activator.activate(program, vsUri("/ZTEST"))

        expect(mockStatelessClient.getObjectSource).not.toHaveBeenCalled()
      })
    })

    it("returns the error summary when the activation request throws", async () => {
      const clas = abapObject({ name: "ZCL_TEST", type: "CLAS/OC", path: classUri })
      mockClient.activate.mockRejectedValue(new Error("socket ECONNRESET"))
      const activator = AdtObjectActivator.get("conn")

      const result = await activator.activate(clas, vsUri("/ZCL_TEST"))

      expect(result.ok).toBe(false)
      expect(result.summary).toContain("Connection lost during activation")
    })
  })
})
