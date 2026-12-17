const { allDocuments, clientAndObjfromUrl, getDocument, getObject, getVscUrl, sendDiagnostics } =
  vi.hoisted(() => ({
    allDocuments: vi.fn(),
    clientAndObjfromUrl: vi.fn(),
    getDocument: vi.fn(),
    getObject: vi.fn(),
    getVscUrl: vi.fn(),
    sendDiagnostics: vi.fn()
  }))

vi.mock("./clientManager", () => ({
  connection: { sendDiagnostics },
  log: vi.fn()
}))

vi.mock("./objectManager", () => ({ getObject, vscUrl: getVscUrl }))
vi.mock("./server", () => ({ documents: { all: allDocuments, get: getDocument } }))
vi.mock("vscode-abap-remote-fs-sharedapi", async importOriginal => ({
  ...(await importOriginal<typeof import("vscode-abap-remote-fs-sharedapi")>()),
  objectIsValid: () => true
}))
vi.mock("./utilities", async importOriginal => ({
  ...(await importOriginal<typeof import("./utilities")>()),
  clientAndObjfromUrl
}))

import type { TextDocument } from "vscode-languageserver"
import { syntaxCheck } from "./syntaxcheck"

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

test("reports a related include diagnostic on the checked file when it cannot be mapped", async () => {
  vi.useFakeTimers()

  const document = {
    uri: "file:///workspace/zreport.prog.abap",
    getText: () => "DATA lv_value TYPE i."
  } as TextDocument
  const mainUrl = "/sap/bc/adt/programs/programs/zreport/source/main"
  const unmappableUrl = "/sap/bc/adt/programs/includes/dbpnpcom/source/main"
  const syntaxCheckBackend = vi.fn().mockResolvedValue([
    { uri: mainUrl, line: 1, offset: 5, text: "Unknown identifier", severity: "E" },
    { uri: unmappableUrl, line: 1, offset: 1, text: "Framework warning", severity: "W" },
    { uri: mainUrl, line: 1, offset: 10, text: "Type mismatch", severity: "E" }
  ])

  clientAndObjfromUrl.mockResolvedValue({
    confKey: "dev",
    client: {
      statelessClone: {
        getObjectSource: vi.fn(),
        syntaxCheck: syntaxCheckBackend
      }
    }
  })
  getObject.mockResolvedValue({ url: mainUrl, mainUrl, type: "PROG/P" })
  getVscUrl.mockRejectedValue(new Error("File not found"))
  getDocument.mockReturnValue(document)
  allDocuments.mockReturnValue([document])

  syntaxCheck(document)
  await vi.advanceTimersByTimeAsync(500)

  expect(getVscUrl).toHaveBeenCalledWith("dev", unmappableUrl, true)
  expect(syntaxCheckBackend).toHaveBeenCalledOnce()
  expect(sendDiagnostics).toHaveBeenCalledOnce()
  expect(sendDiagnostics).toHaveBeenCalledWith({
    uri: document.uri,
    diagnostics: [
      expect.objectContaining({ message: "E: Unknown identifier", source: "ABAPfs", severity: 1 }),
      expect.objectContaining({
        message: `W: [${unmappableUrl} line 1] Framework warning`,
        source: "ABAPfs",
        severity: 2,
        range: expect.objectContaining({
          start: expect.objectContaining({ line: 0, character: 0 })
        })
      }),
      expect.objectContaining({ message: "E: Type mismatch", source: "ABAPfs", severity: 1 })
    ]
  })
})
