import type { CancellationToken } from "vscode"
import { readSystemOneFeature, scoreSystemOneCandidates } from "../systemOne"

const rankBatchSize = 10
const rankTimeoutMs = 120000
const maxRankedMatches = 100
export const maxCodeChars = 1500

export interface SourceMatch {
  object: string
  type: string
  /** Only for logs; not sent to the model. */
  location: string
  /** The matched line and its context; the matched line starts with "> ". */
  code: string
}

export function clipMatchContext(code: string, match?: { start: number; end: number }): string {
  if (code.length <= maxCodeChars) return code
  const matchStart = match?.start ?? code.search(/^> /m)
  if (matchStart < 0) return code.slice(0, maxCodeChars)
  const nextLine = code.indexOf("\n", matchStart)
  const matchEnd = match?.end ?? (nextLine < 0 ? code.length : nextLine)
  const matchLength = matchEnd - matchStart
  const budget = Math.max(maxCodeChars, matchLength)
  const start = Math.min(
    Math.max(0, matchStart - Math.floor((budget - matchLength) / 2)),
    Math.max(0, code.length - budget)
  )
  return code.slice(start, start + budget)
}

export async function rankSourceMatches<M extends SourceMatch>(
  matches: M[],
  searchTerm: string,
  isRegexp: boolean,
  intent: string | undefined,
  token: CancellationToken
): Promise<{ matches: M[]; note?: string }> {
  const raw = { matches }
  if (!intent || !matches.length || token.isCancellationRequested) return raw
  const feature = readSystemOneFeature("searchSource")
  if (!feature) return raw
  const { engine, cutoff } = feature
  if (matches.length > maxRankedMatches)
    return {
      matches,
      note: `Not ranked: ${matches.length} matches is more than the ${maxRankedMatches} that can be ranked. Use a narrower objectName or searchTerm, or omit intent.`
    }

  const scores = await scoreSystemOneCandidates({
    feature: "searchSource",
    engine,
    state: { intent, searchTerm, searchMode: isRegexp ? "regular expression" : "literal text" },
    candidates: matches,
    batchSize: rankBatchSize,
    timeoutMs: rankTimeoutMs,
    token,
    question: match => ({
      type: "noul",
      instructions: {
        question:
          "Based only on the supplied `candidate` code, where the line marked with `>` is a match for `searchTerm`, does this match fit what `intent` is looking for?",
        candidate: {
          object: match.object,
          type: match.type,
          code: clipMatchContext(match.code)
        }
      },
      criteria: {
        true: "The marked line, in its surrounding code, is the kind of occurrence `intent` describes.",
        false:
          "The match is incidental or unrelated to `intent`, such as a comment, a similar name, or a different use of the same text."
      }
    }),
    label: match => `${match.object} ${match.location}`
  })
  if (!scores) return raw

  const retained = matches.filter((_, index) => scores[index] >= cutoff)
  if (!retained.length)
    return {
      matches,
      note: `No match scored at least ${cutoff} for the intent. These are all the matches.`
    }
  const hidden = matches.length - retained.length
  return {
    matches: retained,
    note:
      `Showing ${retained.length} of ${matches.length} matches that scored at least ${cutoff} for the intent, judged by each matched line and its context.` +
      (hidden
        ? ` ${hidden} lower-scored matches are hidden; repeat the search without intent to see them.`
        : "")
  }
}
