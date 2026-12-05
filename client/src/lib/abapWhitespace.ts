import { Tokens } from "@abaplint/core"
import { parseAbapFile } from "./functions"

/** Normalize only gaps between tokens; literal and comment text is never rewritten. */
export function normalizeAbapWhitespace(
  fileName: string,
  source: string,
  mode: "horizontal" | "trailing" = "horizontal"
): string {
  if (!source) return ""
  const parsed =
    parseAbapFile(fileName, source) ??
    parseAbapFile(`${fileName.replace(/\.abap$/i, "")}.prog.abap`, source)
  if (!parsed) throw new Error(`ABAPLint tokenization failed for ${fileName}`)

  const gapText = (gap: string, terminal = false) => {
    if (!/^[ \t\r\n]*$/.test(gap))
      throw new Error(`ABAPLint token coverage is incomplete for ${fileName}`)
    if (mode === "horizontal") return gap.replace(/[ \t]+/g, " ")
    const trimmed = gap.replace(/[ \t]+(?=\n)/g, "")
    return terminal ? trimmed.replace(/[ \t\n]+$/, "") : trimmed
  }
  let cursor = 0
  let normalized = ""
  for (const token of parsed.getTokens(true)) {
    let start = cursor
    while (start < source.length && /[ \t\r\n]/.test(source[start])) start++
    const tokenText = token.getStr()
    // Unsupported multiline literals can be lexed as identifiers. Do not normalize their gaps.
    if (
      (token instanceof Tokens.Identifier && /[|`]/.test(tokenText)) ||
      (token instanceof Tokens.StringToken &&
        (tokenText.length < 2 || tokenText[0] !== tokenText[tokenText.length - 1]))
    )
      throw new Error(`ABAPLint could not tokenize a literal in ${fileName}`)
    if (!source.startsWith(tokenText, start))
      throw new Error(`ABAPLint token coverage is inconsistent for ${fileName}`)
    normalized += gapText(source.slice(cursor, start)) + tokenText
    cursor = start + tokenText.length
  }
  return normalized + gapText(source.slice(cursor), true)
}
