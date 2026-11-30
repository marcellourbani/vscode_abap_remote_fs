import { readFileSync } from "node:fs"
import { normalizeSource, sameSource, verifyInactiveSource } from "./inactiveSourceVerification"

describe("source comparison shared by editing and experimental activation", () => {
  it("only ignores CRLF, trailing spaces/tabs, and terminal blank lines", () => {
    expect(sameSource("WRITE 'x'. \t\r\n\r\n", "WRITE 'x'.\n")).toBe(true)
    expect(normalizeSource("\tWRITE 'x'. \t\n")).toBe("\tWRITE 'x'.")
  })

  it.each([
    ["WRITE 'a  b'.", "WRITE 'a b'."],
    ["WRITE `a  b`.", "WRITE `a b`."],
    ["WRITE |a  b|.", "WRITE |a b|."],
    ["WRITE 'it''s  here'.", "WRITE 'it''s here'."],
    ["WRITE |a\\|  b|.", "WRITE |a\\| b|."],
    ["WRITE 'a'.", "WRITE 'A'."],
    ["WRITE 'a'.", "WRITE  'a'."],
    [" WRITE 'a'.", "WRITE 'a'."],
    ["WRITE |a\n  b|.", "WRITE |a\n b|."],
    ["WRITE |a  \nb|.", "WRITE |a \nb|."],
    ["WRITE `a  \nb`.", "WRITE `a \nb`."],
    ["WRITE 'a'.\n\nWRITE 'b'.", "WRITE 'a'.\nWRITE 'b'."]
  ])("does not hide a source difference: %s", (left, right) => {
    expect(sameSource(left, right)).toBe(false)
  })

  it.each(["'text'", "`text`", "|text|", "|a { value } b|"])(
    "detects adding/removing %s without changing comparison policy",
    literal => {
      const before = "rv = value."
      const after = `rv = ${literal}.`
      expect(sameSource(before, after)).toBe(false)
      expect(sameSource(after, before)).toBe(false)
      expect(sameSource(`${after}  \r\n\r\n`, `${after}\n`)).toBe(true)
    }
  )

  it("normalizes gaps without rewriting template text or delimiter-bearing comments", () => {
    // Unsupported multiline literals fall back to exact comparison, including outer whitespace.
    expect(sameSource("WRITE |a  \nb|.  \n", "WRITE |a  \nb|.\n")).toBe(false)
    expect(sameSource('WRITE value.  \n" | ` comment\n', 'WRITE value.\n" | ` comment\n')).toBe(
      true
    )
  })

  it("keeps the experimental setting application-scoped and disabled by default", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("../../../package.json", import.meta.url), "utf8")
    )
    const configurations = [manifest.contributes.configuration].flat()
    const setting = configurations
      .map(config => config.properties?.["abapfs.activation.experimentalVerification"])
      .find(Boolean)
    expect(setting).toMatchObject({ type: "boolean", default: false, scope: "application" })
    expect(setting.tags).toContain("experimental")
  })

  it("verifies literal whitespace changes rather than accepting stale source", async () => {
    vi.useFakeTimers()
    try {
      const read = vi.fn().mockResolvedValue("WRITE 'a b'.")
      const result = verifyInactiveSource(read, "WRITE 'a  b'.", "WRITE 'previous'.").then(
        () => undefined,
        error => error as Error
      )
      await vi.runAllTimersAsync()
      expect(await result).toBeInstanceOf(Error)
      expect(read).toHaveBeenCalledTimes(10)
    } finally {
      vi.useRealTimers()
    }
  })
})
