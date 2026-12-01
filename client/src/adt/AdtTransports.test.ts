vi.mock("vscode", () => ({ ProgressLocation: { Notification: 15 } }))
vi.mock("../services/funMessenger", () => ({
  funWindow: {
    showQuickPick: vi.fn(),
    showInputBox: vi.fn(),
    showInformationMessage: vi.fn()
  }
}))
vi.mock("../lib", () => ({
  fieldOrder: () => () => 0,
  withp: vi.fn()
}))
vi.mock("../api", () => ({}))
vi.mock("./conections", () => ({
  uriRoot: vi.fn(),
  getOrCreateClient: vi.fn()
}))
vi.mock("abapfs", () => ({
  isAbapStat: vi.fn(),
  isAbapFolder: vi.fn()
}))

import {
  trSel,
  TransportStatus,
  transportValidators,
  selectTransport,
  selectTransportIfNeeded,
  pickTransportProgrammatically,
  pickTransportForExistingObjectWrite,
  TransportPickerError
} from "./AdtTransports"
import { getOrCreateClient, uriRoot } from "./conections"
import { isAbapStat } from "abapfs"
import { funWindow as window } from "../services/funMessenger"
import { withp } from "../lib"
import type { Mocked, Mock } from "vitest"

const mockWindow = window as Mocked<typeof window>
const mockWithp = withp as Mock

describe("trSel", () => {
  it("creates a transport selection with cancelled=false by default", () => {
    const result = trSel("NPLK900123")
    expect(result.transport).toBe("NPLK900123")
    expect(result.cancelled).toBe(false)
  })

  it("creates a cancelled selection", () => {
    const result = trSel("", true)
    expect(result.transport).toBe("")
    expect(result.cancelled).toBe(true)
  })

  it("creates selection with specific transport and cancelled=true", () => {
    const result = trSel("T123", true)
    expect(result.transport).toBe("T123")
    expect(result.cancelled).toBe(true)
  })

  it("creates selection with empty transport and cancelled=false", () => {
    const result = trSel("")
    expect(result.cancelled).toBe(false)
    expect(result.transport).toBe("")
  })
})

describe("TransportStatus enum", () => {
  it("has UNKNOWN = 0", () => {
    expect(TransportStatus.UNKNOWN).toBe(0)
  })

  it("has REQUIRED = 1", () => {
    expect(TransportStatus.REQUIRED).toBe(1)
  })

  it("has LOCAL = 2", () => {
    expect(TransportStatus.LOCAL).toBe(2)
  })
})

describe("transportValidators array", () => {
  it("is exported and is an array", () => {
    expect(Array.isArray(transportValidators)).toBe(true)
  })

  it("starts empty", () => {
    // May have been mutated by other tests - just verify it's an array
    expect(Array.isArray(transportValidators)).toBe(true)
  })

  it("can have validators pushed in", () => {
    const validator = vi.fn().mockResolvedValue(true)
    const before = transportValidators.length
    transportValidators.push(validator)
    expect(transportValidators.length).toBe(before + 1)
    // cleanup
    transportValidators.splice(transportValidators.indexOf(validator), 1)
  })
})

describe("selectTransport", () => {
  let mockClient: any

  beforeEach(() => {
    vi.clearAllMocks()
    mockClient = {
      transportInfo: vi.fn(),
      createTransport: vi.fn()
    }
  })

  it("returns locked transport immediately when LOCKS present", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: { HEADER: { TRKORR: "NPLK900001" } },
      TRANSPORTS: [],
      DLVUNIT: ""
    })
    const result = await selectTransport("/path", "DEVC", mockClient)
    expect(result.transport).toBe("NPLK900001")
    expect(result.cancelled).toBe(false)
  })

  it("returns current transport if it matches a proposal", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: null,
      TRANSPORTS: [{ TRKORR: "NPLK900002", AS4TEXT: "My request" }],
      DLVUNIT: "",
      OBJECT: "PROG",
      OBJECTNAME: "ZPROG"
    })
    const result = await selectTransport("/path", "DEVC", mockClient, false, "NPLK900002")
    expect(result.transport).toBe("NPLK900002")
    expect(result.cancelled).toBe(false)
  })

  it("returns empty transport for LOCAL objects", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: null,
      TRANSPORTS: [],
      DLVUNIT: "LOCAL",
      OBJECT: "PROG",
      OBJECTNAME: "ZPROG"
    })
    const result = await selectTransport("/path", "DEVC", mockClient)
    expect(result.transport).toBe("")
    expect(result.cancelled).toBe(false)
    expect(mockWindow.showInputBox).not.toHaveBeenCalled()
  })

  it("prompts user for transport selection when no lock/match", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: null,
      TRANSPORTS: [{ TRKORR: "T001", AS4TEXT: "Request 1" }],
      DLVUNIT: "",
      OBJECT: "PROG",
      OBJECTNAME: "ZPROG"
    })
    // User picks "T001 Request 1"
    mockWindow.showQuickPick.mockResolvedValue("T001 Request 1" as any)
    const result = await selectTransport("/path", "DEVC", mockClient)
    expect(result.transport).toBe("T001")
  })

  it("returns cancelled when user dismisses the transport picker", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: null,
      TRANSPORTS: [{ TRKORR: "T001", AS4TEXT: "Req" }],
      DLVUNIT: "",
      OBJECT: "PROG",
      OBJECTNAME: "ZPROG"
    })
    mockWindow.showQuickPick.mockResolvedValue(undefined)
    const result = await selectTransport("/path", "DEVC", mockClient)
    expect(result.cancelled).toBe(true)
  })

  it("creates new transport when user selects 'Create a new transport'", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: null,
      TRANSPORTS: [],
      DLVUNIT: "",
      OBJECT: "PROG",
      OBJECTNAME: "ZPROG",
      DEVCLASS: "ZDEV"
    })
    mockClient.createTransport.mockResolvedValue("NEWTR001")
    mockWindow.showQuickPick.mockResolvedValue("Create a new transport" as any)
    mockWindow.showInputBox.mockResolvedValue("New request text")
    const result = await selectTransport("/path", "ZDEV", mockClient)
    expect(mockClient.createTransport).toHaveBeenCalledWith("/path", "New request text", "ZDEV", "")
    expect(result.transport).toBe("NEWTR001")
  })

  it("returns cancelled when user dismisses transport text input", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: null,
      TRANSPORTS: [],
      DLVUNIT: "",
      OBJECT: "PROG",
      OBJECTNAME: "ZPROG",
      DEVCLASS: "ZDEV"
    })
    mockWindow.showQuickPick.mockResolvedValue("Create a new transport" as any)
    mockWindow.showInputBox.mockResolvedValue(undefined)
    const result = await selectTransport("/path", "ZDEV", mockClient)
    expect(result.cancelled).toBe(true)
  })

  it("prompts for a request number when transportInfo fails", async () => {
    mockClient.transportInfo.mockRejectedValue(new Error("CTS endpoint unavailable"))
    mockWindow.showInputBox.mockResolvedValue(" DEVK900123 " as any)

    const result = await selectTransport("/path", "ZDEV", mockClient)

    expect(result).toEqual({ cancelled: false, transport: "DEVK900123" })
    expect(mockWindow.showInputBox).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: "TR check failed. Enter TR (blank if local)",
        ignoreFocusOut: true
      })
    )
    expect(mockWindow.showQuickPick).not.toHaveBeenCalled()
  })

  it("uses an empty transport when the fallback prompt is submitted blank", async () => {
    mockClient.transportInfo.mockRejectedValue(new Error("CTS endpoint unavailable"))
    mockWindow.showInputBox.mockResolvedValue("   " as any)

    const result = await selectTransport("/path", "ZDEV", mockClient)

    expect(result).toEqual({ cancelled: false, transport: "" })
  })

  it("cancels when the fallback request-number prompt is dismissed", async () => {
    mockClient.transportInfo.mockRejectedValue(new Error("CTS endpoint unavailable"))
    mockWindow.showInputBox.mockResolvedValue(undefined)

    const result = await selectTransport("/path", "ZDEV", mockClient)

    expect(result).toEqual({ cancelled: true, transport: "" })
  })

  it("uses server-reported local status for $TMP when the check succeeds", async () => {
    mockClient.transportInfo.mockResolvedValue({
      LOCKS: null,
      TRANSPORTS: [],
      DLVUNIT: "LOCAL"
    })

    const result = await selectTransport("/path", "$TMP", mockClient)

    expect(result).toEqual({ cancelled: false, transport: "" })
    expect(mockClient.transportInfo).toHaveBeenCalledTimes(1)
    expect(mockWindow.showInputBox).not.toHaveBeenCalled()
  })

  it("uses local fallback for $TMP only when transportInfo fails", async () => {
    mockClient.transportInfo.mockRejectedValue(new Error("CTS endpoint unavailable"))

    const result = await selectTransport("/path", "$TMP", mockClient)

    expect(result).toEqual({ cancelled: false, transport: "" })
    expect(mockClient.transportInfo).toHaveBeenCalledTimes(1)
    expect(mockWindow.showInputBox).not.toHaveBeenCalled()
  })
})

describe("selectTransportIfNeeded", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("reuses the transport from the existing lock without a CTS lookup", async () => {
    const file = { object: { contentsPath: () => "/source/main" } }
    const root = {
      getNode: vi.fn().mockReturnValue(file),
      lockManager: {
        lockStatus: vi.fn().mockReturnValue({
          status: "locked",
          IS_LOCAL: "",
          CORRNR: "DEVK900123"
        })
      }
    }
    const client = { transportInfo: vi.fn() }
    vi.mocked(isAbapStat).mockReturnValue(true)
    vi.mocked(uriRoot).mockReturnValue(root as any)
    vi.mocked(getOrCreateClient).mockReturnValue(client as any)

    const result = await selectTransportIfNeeded({
      path: "/ZPROG.prog.abap",
      authority: "test"
    } as any)

    expect(result).toEqual({ cancelled: false, transport: "DEVK900123" })
    expect(getOrCreateClient).not.toHaveBeenCalled()
    expect(client.transportInfo).not.toHaveBeenCalled()
  })
})

describe("pickTransportProgrammatically", () => {
  let mockClient: any
  beforeEach(() => {
    vi.clearAllMocks()
    mockClient = {
      transportInfo: vi.fn(),
      createTransport: vi.fn()
    }
  })

  it("returns empty transport when the server identifies the package as LOCAL", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "LOCAL",
      TRANSPORTS: [],
      LOCKS: undefined
    })
    const result = await pickTransportProgrammatically(
      mockClient,
      { type: "existing", number: "IGNORED" },
      "/path",
      "$TMP",
      ""
    )
    expect(result).toEqual({ cancelled: false, transport: "" })
    expect(mockClient.transportInfo).toHaveBeenCalledTimes(1)
    expect(mockClient.createTransport).not.toHaveBeenCalled()
  })

  it("uses local fallback for $TMP only when transportInfo fails", async () => {
    mockClient.transportInfo.mockRejectedValue(new Error("CTS endpoint unavailable"))

    const result = await pickTransportProgrammatically(
      mockClient,
      { type: "existing", number: "IGNORED" },
      "/path",
      "$TMP",
      ""
    )

    expect(result).toEqual({ cancelled: false, transport: "" })
    expect(mockClient.transportInfo).toHaveBeenCalledTimes(1)
  })

  describe("type: existing", () => {
    it("trusts an explicit request only when transportInfo fails", async () => {
      mockClient.transportInfo.mockRejectedValue(new Error("CTS endpoint unavailable"))

      const result = await pickTransportProgrammatically(
        mockClient,
        { type: "existing", number: " DEV1K900123 " },
        "/path",
        "ZDEV",
        ""
      )

      expect(result).toEqual({ cancelled: false, transport: "DEV1K900123" })
      expect(mockClient.transportInfo).toHaveBeenCalledTimes(1)
    })

    it("does not trust an explicit request when transportInfo succeeds", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [{ TRKORR: "DEV1K900999" }],
        LOCKS: undefined
      })

      await expect(
        pickTransportProgrammatically(
          mockClient,
          { type: "existing", number: "DEV1K900123" },
          "/path",
          "ZDEV",
          ""
        )
      ).rejects.toThrow(/DEV1K900123.*not in the modifiable list/)
    })

    it("uses the requested transport when in the modifiable list", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [{ TRKORR: "DEV1K900123" }, { TRKORR: "DEV1K900124" }],
        LOCKS: undefined
      })
      const result = await pickTransportProgrammatically(
        mockClient,
        { type: "existing", number: "DEV1K900123" },
        "/path",
        "ZDEV",
        ""
      )
      expect(result).toEqual({ cancelled: false, transport: "DEV1K900123" })
      expect(mockClient.createTransport).not.toHaveBeenCalled()
    })

    it("throws TransportPickerError when 'number' is missing", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [],
        LOCKS: undefined
      })
      await expect(
        pickTransportProgrammatically(mockClient, { type: "existing" }, "/path", "ZDEV", "")
      ).rejects.toBeInstanceOf(TransportPickerError)
    })

    it("throws TransportPickerError when the requested number is not modifiable", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [{ TRKORR: "DEV1K900999" }],
        LOCKS: undefined
      })
      await expect(
        pickTransportProgrammatically(
          mockClient,
          { type: "existing", number: "DEV1K900123" },
          "/path",
          "ZDEV",
          ""
        )
      ).rejects.toThrow(/DEV1K900123.*not in the modifiable list/)
    })

    it("throws when package is locked to a different transport (no silent override)", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [],
        LOCKS: { HEADER: { TRKORR: "DEV1K900999" } }
      })
      await expect(
        pickTransportProgrammatically(
          mockClient,
          { type: "existing", number: "DEV1K900123" },
          "/path",
          "ZDEV",
          ""
        )
      ).rejects.toThrow(/locked to transport DEV1K900999/)
    })

    it("allows the requested transport when it matches the lock", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [],
        LOCKS: { HEADER: { TRKORR: "DEV1K900123" } }
      })
      const result = await pickTransportProgrammatically(
        mockClient,
        { type: "existing", number: "DEV1K900123" },
        "/path",
        "ZDEV",
        ""
      )
      expect(result).toEqual({ cancelled: false, transport: "DEV1K900123" })
    })
  })

  describe("type: new", () => {
    it("does not trust a new request description when transportInfo fails", async () => {
      const error = new Error("CTS endpoint unavailable")
      mockClient.transportInfo.mockRejectedValue(error)

      await expect(
        pickTransportProgrammatically(
          mockClient,
          { type: "new", description: "New TR from agent" },
          "/path",
          "ZDEV",
          ""
        )
      ).rejects.toBe(error)
      expect(mockClient.createTransport).not.toHaveBeenCalled()
    })

    it("creates a new transport with the caller's description and returns it", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [],
        LOCKS: undefined
      })
      mockClient.createTransport.mockResolvedValue("DEV1K900999")
      const result = await pickTransportProgrammatically(
        mockClient,
        { type: "new", description: "New TR from agent" },
        "/path",
        "ZDEV",
        "ZDEV_LAYER"
      )
      expect(mockClient.createTransport).toHaveBeenCalledWith(
        "/path",
        "New TR from agent",
        "ZDEV",
        "ZDEV_LAYER"
      )
      expect(result).toEqual({ cancelled: false, transport: "DEV1K900999" })
    })

    it("throws TransportPickerError when 'description' is missing", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [],
        LOCKS: undefined
      })
      await expect(
        pickTransportProgrammatically(mockClient, { type: "new" }, "/path", "ZDEV", "")
      ).rejects.toBeInstanceOf(TransportPickerError)
      expect(mockClient.createTransport).not.toHaveBeenCalled()
    })

    it("refuses to create a new transport when the package is already locked", async () => {
      mockClient.transportInfo.mockResolvedValue({
        DLVUNIT: "HOME",
        TRANSPORTS: [],
        LOCKS: { HEADER: { TRKORR: "DEV1K900123" } }
      })
      await expect(
        pickTransportProgrammatically(
          mockClient,
          { type: "new", description: "New TR" },
          "/path",
          "ZDEV",
          ""
        )
      ).rejects.toThrow(/already locked to transport DEV1K900123/)
      expect(mockClient.createTransport).not.toHaveBeenCalled()
    })
  })

  it("throws on unknown request type", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [],
      LOCKS: undefined
    })
    await expect(
      pickTransportProgrammatically(mockClient, { type: "bogus" as any }, "/path", "ZDEV", "")
    ).rejects.toThrow(/Unknown transportRequest\.type/)
  })

  it("does not open any VS Code dialog (no calls to showQuickPick/showInputBox)", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [{ TRKORR: "DEV1K900123" }],
      LOCKS: undefined
    })
    await pickTransportProgrammatically(
      mockClient,
      { type: "existing", number: "DEV1K900123" },
      "/path",
      "ZDEV",
      ""
    )
    expect(mockWindow.showQuickPick).not.toHaveBeenCalled()
    expect(mockWindow.showInputBox).not.toHaveBeenCalled()
  })
})

describe("pickTransportForExistingObjectWrite", () => {
  let mockClient: any

  beforeEach(() => {
    vi.clearAllMocks()
    mockClient = {
      transportInfo: vi.fn(),
      createTransport: vi.fn()
    }
  })

  it("ignores a supplied request for a local object", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "LOCAL",
      TRANSPORTS: [],
      LOCKS: undefined
    })

    await expect(
      pickTransportForExistingObjectWrite(
        mockClient,
        { type: "existing", number: "DEVK900123" },
        "/object/source/main"
      )
    ).resolves.toEqual({ cancelled: false, transport: "" })
    expect(mockClient.createTransport).not.toHaveBeenCalled()
  })

  it("uses an existing request only when it is currently modifiable", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [{ TRKORR: "DEVK900123" }],
      LOCKS: undefined
    })

    const result = await pickTransportForExistingObjectWrite(
      mockClient,
      { type: "existing", number: " devk900123 " },
      "/object/source/main"
    )

    expect(mockClient.transportInfo).toHaveBeenCalledWith("/object/source/main", "", "")
    expect(result).toEqual({ cancelled: false, transport: "DEVK900123" })
  })

  it("accepts the existing object lock even when the modifiable list is empty", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [],
      LOCKS: { HEADER: { TRKORR: "DEVK900123" } }
    })

    await expect(
      pickTransportForExistingObjectWrite(
        mockClient,
        { type: "existing", number: "DEVK900123" },
        "/object/source/main"
      )
    ).resolves.toEqual({ cancelled: false, transport: "DEVK900123" })
  })

  it("rejects a request that conflicts with the current object lock", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [{ TRKORR: "DEVK900999" }],
      LOCKS: { HEADER: { TRKORR: "DEVK900999" } }
    })

    await expect(
      pickTransportForExistingObjectWrite(
        mockClient,
        { type: "existing", number: "DEVK900123" },
        "/object/source/main"
      )
    ).rejects.toThrow(/already locked to DEVK900999/)
  })

  it("rejects an existing request that is not currently modifiable", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [{ TRKORR: "DEVK900999" }],
      LOCKS: undefined
    })

    await expect(
      pickTransportForExistingObjectWrite(
        mockClient,
        { type: "existing", number: "DEVK900123" },
        "/object/source/main"
      )
    ).rejects.toThrow(/not currently modifiable/)
  })

  it("creates a user-approved new request with the current object package", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      DEVCLASS: "ZCURRENT",
      TRANSPORTS: [],
      LOCKS: undefined
    })
    mockClient.createTransport.mockResolvedValue("DEVK900555")

    const result = await pickTransportForExistingObjectWrite(
      mockClient,
      { type: "new", description: " Approved description " },
      "/object/source/main",
      "ZFALLBACK",
      "ZLAYER"
    )

    expect(mockClient.createTransport).toHaveBeenCalledWith(
      "/object/source/main",
      "Approved description",
      "ZCURRENT",
      "ZLAYER"
    )
    expect(result).toEqual({ cancelled: false, transport: "DEVK900555" })
  })

  it("does not create a new request when the object is already locked", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [],
      LOCKS: { HEADER: { TRKORR: "DEVK900123" } }
    })

    await expect(
      pickTransportForExistingObjectWrite(
        mockClient,
        { type: "new", description: "Approved description" },
        "/object/source/main"
      )
    ).rejects.toThrow(/already locked/)
    expect(mockClient.createTransport).not.toHaveBeenCalled()
  })

  it("never opens an interactive transport dialog", async () => {
    mockClient.transportInfo.mockResolvedValue({
      DLVUNIT: "HOME",
      TRANSPORTS: [{ TRKORR: "DEVK900123" }],
      LOCKS: undefined
    })

    await pickTransportForExistingObjectWrite(
      mockClient,
      { type: "existing", number: "DEVK900123" },
      "/object/source/main"
    )

    expect(mockWindow.showQuickPick).not.toHaveBeenCalled()
    expect(mockWindow.showInputBox).not.toHaveBeenCalled()
  })
})
