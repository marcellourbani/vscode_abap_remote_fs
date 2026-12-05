vi.mock("vscode", () => ({ Uri: {} }))
vi.mock("../../adt/conections", () => ({ getOrCreateClient: vi.fn() }))
vi.mock("../../config", () => ({ RemoteManager: { get: vi.fn() } }))
vi.mock("../../lib", () => ({ parseAbapFile: () => null }))

import { normalizeAbap, prettyPrint } from "./prettyprint"
import { getOrCreateClient } from "../../adt/conections"
import { RemoteManager } from "../../config"
import { type Uri } from "vscode"

describe("revision formatter acquisition", () => {
  test("does not acquire a client for local formatting", async () => {
    vi.mocked(RemoteManager.get).mockReturnValue({
      byId: () => ({ diff_formatter: "Simple" })
    } as unknown as ReturnType<typeof RemoteManager.get>)
    const uri = { authority: "example", path: "/demo.abap" } as Uri
    await expect(prettyPrint(uri, "WRITE 'Hello'.")).resolves.toBe("write 'Hello'.")
    expect(getOrCreateClient).not.toHaveBeenCalled()
  })

  test("acquires a current client for SAP formatting", async () => {
    vi.mocked(RemoteManager.get).mockReturnValue({
      byId: () => ({ diff_formatter: "ADT formatter" })
    } as unknown as ReturnType<typeof RemoteManager.get>)
    const prettyPrinter = vi.fn().mockResolvedValue("formatted")
    vi.mocked(getOrCreateClient).mockResolvedValue({ prettyPrinter } as unknown as Awaited<
      ReturnType<typeof getOrCreateClient>
    >)
    const uri = { authority: "example", path: "/demo.abap" } as Uri
    await expect(prettyPrint(uri, "source")).resolves.toBe("formatted")
    expect(getOrCreateClient).toHaveBeenCalledWith("example")
    expect(prettyPrinter).toHaveBeenCalledWith("source")
  })
})

describe("normalizeAbap", () => {
  test("lowercases ABAP keywords", () => {
    expect(normalizeAbap("DATA lv_test TYPE string.")).toBe("data lv_test type string.")
  })

  test("preserves full-line comments starting with *", () => {
    expect(normalizeAbap("* This is a COMMENT")).toBe("* This is a COMMENT")
  })

  test('preserves inline comments starting with "', () => {
    const input = '  data lv_x TYPE i. "This IS a Comment'
    const result = normalizeAbap(input)
    expect(result).toContain('"This IS a Comment')
    // The part before comment should be lowered
    expect(result).toMatch(/^\s+data lv_x type i\./)
  })

  test("preserves indented comment lines", () => {
    expect(normalizeAbap('  "Full Line Comment HERE')).toBe('  "Full Line Comment HERE')
  })

  test("preserves string literals", () => {
    const input = "WRITE 'Hello WORLD'."
    const result = normalizeAbap(input)
    expect(result).toBe("write 'Hello WORLD'.")
  })

  test("preserves multiple string literals", () => {
    const input = "CONCATENATE 'HELLO' 'WORLD' INTO lv_result."
    const result = normalizeAbap(input)
    expect(result).toBe("concatenate 'HELLO' 'WORLD' into lv_result.")
  })

  test("handles empty string", () => {
    expect(normalizeAbap("")).toBe("")
  })

  test("handles multiline input", () => {
    const input = "DATA lv_a TYPE i.\n* Comment\nWRITE lv_a."
    const result = normalizeAbap(input)
    expect(result).toBe("data lv_a type i.\n* Comment\nwrite lv_a.")
  })

  test("handles string with inline comment after it", () => {
    const input = `DATA lv_x VALUE 'TEST'. "Keep THIS`
    const result = normalizeAbap(input)
    expect(result).toContain("data lv_x value 'TEST'.")
    expect(result).toContain('"Keep THIS')
  })
})
