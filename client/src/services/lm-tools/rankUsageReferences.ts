import type { CancellationToken } from "vscode"
import { readSystemOneFeature, scoreSystemOneCandidates } from "../systemOne"
import { clipMatchContext, maxCodeChars } from "./rankSourceMatches"

const rankBatchSize = 10
const rankTimeoutMs = 120000
const maxRankedReferences = 100
// ADT returns one snippet per matched line, so one statement can span several snippets
const maxGroupLineGap = 5
/** Snippets shown per reference; a scoring group never exceeds it, so the scored lines are always shown. */
export const maxDisplayedSnippets = 5

export interface RankableReference {
  fullName: string
  "adtcore:type"?: string
}

export interface UsageSnippet {
  line?: number
  text: string
}

interface SnippetGroup {
  /** Positions in the reference's snippet list, in line order. */
  indexes: number[]
  snippet: string
}

function groupSnippets(snippets: readonly UsageSnippet[]): SnippetGroup[] {
  const groups: SnippetGroup[] = []
  const located = snippets
    .map((snippet, index) => ({ ...snippet, index }))
    .filter(snippet => Number.isInteger(snippet.line) && snippet.line! > 0)
    .sort((left, right) => left.line! - right.line!)
  let current: SnippetGroup | undefined
  let lastLine = 0
  for (const { line, text, index } of located) {
    const gap = line! - lastLine
    const joined = `${current?.snippet}${gap > 1 ? "\n...\n" : "\n"}${text}`
    if (
      current &&
      gap <= maxGroupLineGap &&
      current.indexes.length < maxDisplayedSnippets &&
      joined.length <= maxCodeChars
    ) {
      current.snippet = joined
      current.indexes.push(index)
    } else {
      current = { indexes: [index], snippet: text }
      groups.push(current)
    }
    lastLine = line!
  }
  const grouped = new Set(located.map(entry => entry.index))
  snippets.forEach((snippet, index) => {
    if (!grouped.has(index)) groups.push({ indexes: [index], snippet: snippet.text })
  })
  return groups
}

function clipUsageSnippet(snippet: string, target: { name: string; searchTerm?: string }): string {
  const pattern = [target.searchTerm, target.name]
    .filter((symbol): symbol is string => !!symbol)
    .map(symbol => symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")
  if (!pattern) return snippet
  const matches = [...snippet.matchAll(new RegExp(pattern, "gi"))]
  if (!matches.length) return snippet
  const first = matches[0].index
  const last = matches[matches.length - 1].index
  const nextLine = snippet.indexOf("\n", last)
  return clipMatchContext(snippet, {
    start: snippet.lastIndexOf("\n", first) + 1,
    end: nextLine < 0 ? snippet.length : nextLine
  })
}

/** Keeps references when any group of nearby snippets fits the intent, and shows only the groups that fit; references without snippets are kept, listed last. */
export async function rankUsageReferences<R extends RankableReference>(
  references: R[],
  getSnippets: () => Map<R, UsageSnippet[]>,
  target: { name: string; type?: string; searchTerm?: string },
  intent: string | undefined,
  token: CancellationToken
): Promise<{ references: R[]; note?: string; snippetOrder?: Map<R, number[]> }> {
  const raw = { references }
  if (!intent || !references.length || token.isCancellationRequested) return raw
  const feature = readSystemOneFeature("findUsages")
  if (!feature) return raw
  const { engine, cutoff } = feature
  if (references.length > maxRankedReferences)
    return {
      references,
      note: `Not ranked: this page has ${references.length} references, more than the ${maxRankedReferences} that can be ranked. Use a smaller maxResults or a filter, or omit intent.`
    }

  const snippets = getSnippets()
  const scorable = references.filter(reference => snippets.get(reference)?.length)
  if (!scorable.length)
    return { references, note: "Not ranked: no source snippets could be retrieved for this page." }

  const candidates = scorable.flatMap(reference =>
    groupSnippets(snippets.get(reference)!).map(group => ({ reference, ...group }))
  )
  const scores = await scoreSystemOneCandidates({
    feature: "findUsages",
    engine,
    state: {
      intent,
      target: {
        name: target.name,
        type: target.type ?? "any ABAP object type",
        symbol: target.searchTerm ?? target.name
      }
    },
    candidates,
    batchSize: rankBatchSize,
    timeoutMs: rankTimeoutMs,
    token,
    question: ({ reference, snippet }) => ({
      type: "noul",
      instructions: {
        question:
          "Based only on the supplied `candidate` snippet, does this reference to `target` match what `intent` is looking for?",
        candidate: {
          object: reference.fullName,
          type: reference["adtcore:type"] ?? "unknown",
          snippet: clipUsageSnippet(snippet, target)
        }
      },
      criteria: {
        true: "The code at this location uses `target` in the way `intent` describes.",
        false:
          "The snippet shows `target` used in a different way than `intent` describes, or does not show it at all."
      }
    }),
    label: ({ reference }) => reference.fullName
  })
  if (!scores) return raw

  const referenceScores = new Map<R, number>()
  for (const [index, { reference }] of candidates.entries())
    referenceScores.set(reference, Math.max(referenceScores.get(reference) ?? 0, scores[index]))
  const scored = scorable
    .map(reference => ({ reference, score: referenceScores.get(reference)! }))
    .sort((left, right) => right.score - left.score)
  const retained = scored.filter(entry => entry.score >= cutoff).map(entry => entry.reference)
  if (!retained.length)
    return {
      references,
      note: `No reference's snippet scored at least ${cutoff} for the intent. These are all the references on this page.`
    }
  const unscored = references.filter(reference => !snippets.get(reference)?.length)
  const snippetOrder = new Map<R, number[]>()
  let hiddenGroups = 0
  for (const reference of retained) {
    const groups = candidates
      .map((candidate, index) => ({ ...candidate, score: scores[index] }))
      .filter(candidate => candidate.reference === reference)
    const fitting = groups.filter(group => group.score >= cutoff)
    hiddenGroups += groups.length - fitting.length
    snippetOrder.set(
      reference,
      fitting.sort((left, right) => right.score - left.score).flatMap(group => group.indexes)
    )
  }
  const hidden = scorable.length - retained.length
  return {
    references: [...retained, ...unscored],
    snippetOrder,
    note:
      `Showing ${retained.length} of ${scorable.length} references on this page whose source snippets scored at least ${cutoff} for the intent.` +
      (hidden
        ? ` ${hidden} lower-scored references are hidden; repeat the search without intent to see them.`
        : "") +
      (hiddenGroups
        ? ` Within the shown references, ${hiddenGroups} lower-scored snippet groups are hidden too.`
        : "") +
      (unscored.length
        ? ` ${unscored.length} references had no source snippet and are listed unranked.`
        : "")
  }
}
