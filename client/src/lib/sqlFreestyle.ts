/**
 * Wraps freestyle SQL so each line fits the length ADT's data preview accepts.
 *
 * SAP's official ADT client (`com.sap.adt.datapreview.core.services.query.QueryService`)
 * keeps `ABAP_MAX_CHAR_COUNT = 255` and wraps a longer query before posting it to
 * `/sap/bc/adt/datapreview/freestyle`, where a line over the limit is rejected with
 * "Max. number of characters in a line exceeds 255".
 *
 * The tokenizer follows the official one: whitespace-separated tokens, never splitting
 * inside a single-quoted literal (ABAP escapes a quote by doubling it) or a double-quoted
 * identifier. One addition was measured on a live 7.50 system: the preview deletes a line
 * break instead of reading it as whitespace, so `OBJ_NAME` + break + `LIKE` arrives as
 * `OBJ_NAMELIKE`. Every line that ends in a break therefore carries a trailing blank, and
 * the wrap keeps one character under the limit so that blank fits.
 */
export const FREESTYLE_SQL_MAX_LINE = 255

export function wrapFreestyleSql(sql: string, maxLine: number = FREESTYLE_SQL_MAX_LINE): string {
  if (!sql || sql.length <= maxLine) return sql

  const lines = sql.replace(/\r\n?/g, "\n").split("\n")
  const wrapped = lines.flatMap(line => wrapLine(line, maxLine))
  for (let index = 0; index < wrapped.length - 1; index++) {
    if (wrapped[index].length > 0 && !/[ \t]$/.test(wrapped[index])) {
      wrapped[index] += " "
    }
  }
  return wrapped.join("\n")
}

function wrapLine(line: string, maxLine: number): string[] {
  if (line.length <= maxLine) return [line]

  const lines: string[] = []
  let current = ""
  let token = ""
  let inSingleQuote = false
  let inDoubleQuote = false
  let pendingSpace = false

  const flush = () => {
    if (!token) return
    const separator = pendingSpace && current.length > 0 ? 1 : 0
    if (current.length > 0 && current.length + separator + token.length > maxLine - 1) {
      lines.push(/[ \t]$/.test(current) ? current : `${current} `)
      current = ""
      pendingSpace = false
    }
    if (pendingSpace && current.length > 0) current += " "
    current += token
    token = ""
    pendingSpace = false
  }

  for (let index = 0; index < line.length; index++) {
    const ch = line[index]
    if (inSingleQuote) {
      token += ch
      if (ch === "'") {
        if (line[index + 1] === "'") {
          token += "'"
          index++
        } else {
          inSingleQuote = false
        }
      }
    } else if (inDoubleQuote) {
      token += ch
      if (ch === '"') inDoubleQuote = false
    } else if (ch === "'") {
      token += ch
      inSingleQuote = true
    } else if (ch === '"') {
      token += ch
      inDoubleQuote = true
    } else if (ch === " " || ch === "\t") {
      flush()
      pendingSpace = true
    } else {
      token += ch
    }
  }
  flush()
  lines.push(current)
  return lines
}
