import { FREESTYLE_SQL_MAX_LINE, wrapFreestyleSql } from "./sqlFreestyle"

const lineLengths = (text: string) => text.split("\n").map(line => line.length)

describe("wrapFreestyleSql", () => {
  test("leaves a short statement untouched", () => {
    const sql = "SELECT mandt, mtext FROM t000"
    expect(wrapFreestyleSql(sql)).toBe(sql)
  })

  test("leaves a short multi-line statement untouched", () => {
    const sql = "SELECT mandt\nFROM t000"
    expect(wrapFreestyleSql(sql)).toBe(sql)
  })

  test("wraps a long statement under the limit", () => {
    const sql = `SELECT ${Array(80).fill("mandt").join(", ")} FROM t000`
    const wrapped = wrapFreestyleSql(sql)

    expect(wrapped).not.toBe(sql)
    for (const length of lineLengths(wrapped)) {
      expect(length).toBeLessThanOrEqual(FREESTYLE_SQL_MAX_LINE)
    }
    // Every line but the last carries the blank that survives the preview's newline deletion.
    const lines = wrapped.split("\n")
    for (const line of lines.slice(0, -1)) expect(line.endsWith(" ")).toBe(true)
  })

  test("keeps every token in order", () => {
    const sql = `SELECT ${Array(80).fill("mandt").join(", ")} FROM t000 WHERE mandt = '100'`
    const wrapped = wrapFreestyleSql(sql)
    expect(wrapped.split(/\s+/).filter(Boolean)).toEqual(sql.split(/\s+/).filter(Boolean))
  })

  test("does not split inside a quoted literal", () => {
    const literal = `'${"x".repeat(260)}'`
    const sql = `SELECT ${literal} FROM t000`
    const wrapped = wrapFreestyleSql(sql)
    expect(wrapped.split("\n").some(line => line.includes(literal))).toBe(true)
  })

  test("handles doubled quotes inside a literal", () => {
    const literal = `'don''t ${"x".repeat(250)}'`
    const sql = `SELECT ${literal} FROM t000 WHERE a = 1`
    const wrapped = wrapFreestyleSql(sql)
    expect(wrapped.split("\n").some(line => line.includes(literal))).toBe(true)
  })

  test("does not split inside a double-quoted identifier", () => {
    const identifier = `"${"x".repeat(260)}"`
    const sql = `SELECT ${identifier} FROM t000`
    const wrapped = wrapFreestyleSql(sql)
    expect(wrapped.split("\n").some(line => line.includes(identifier))).toBe(true)
  })

  test("is idempotent", () => {
    const sql = `SELECT ${Array(80).fill("mandt").join(", ")} FROM t000`
    const once = wrapFreestyleSql(sql)
    expect(wrapFreestyleSql(once)).toBe(once)
  })

  test("wraps with a custom limit", () => {
    const sql = "SELECT a, b, c, d, e FROM t000"
    const wrapped = wrapFreestyleSql(sql, 12)
    for (const length of lineLengths(wrapped)) {
      expect(length).toBeLessThanOrEqual(12)
    }
  })
})
