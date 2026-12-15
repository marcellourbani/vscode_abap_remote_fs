import type { CancellationToken } from "vscode"
import type { ABAPObjectInfo } from "../abapSearchService"
import { readSystemOneFeature, scoreSystemOneCandidates } from "../systemOne"

const rankBatchSize = 20
const rankTimeoutMs = 120000

export async function rankObjectSearchResults(
  objects: ABAPObjectInfo[],
  pattern: string,
  types: string[] | undefined,
  intent: string | undefined,
  token: CancellationToken
): Promise<{ objects: ABAPObjectInfo[]; note?: string }> {
  const raw = { objects }
  const name = pattern.trim().toUpperCase()
  if (
    !intent ||
    !objects.length ||
    token.isCancellationRequested ||
    (!/[*?]/.test(name) && objects.some(object => object.name.toUpperCase() === name))
  )
    return raw

  const feature = readSystemOneFeature("search")
  if (!feature) return raw
  const { engine, cutoff } = feature

  const scores = await scoreSystemOneCandidates({
    feature: "search",
    engine,
    state: { intent, requestedTypes: types?.length ? types : "any ABAP object type" },
    candidates: objects,
    batchSize: rankBatchSize,
    timeoutMs: rankTimeoutMs,
    token,
    question: object => ({
      type: "noul",
      instructions: {
        question:
          "Based only on the supplied `candidate` metadata, is there specific evidence that this ABAP object is worth inspecting for `intent`?",
        candidate: {
          name: object.name,
          type: object.type,
          description: object.description || ""
        }
      },
      criteria: {
        true: "The name or description points to the requested operation or purpose, not just the same business topic.",
        false:
          "The metadata is generic, matches only the business topic, or indicates a different purpose."
      }
    }),
    label: object => object.name
  })
  if (!scores) return raw

  const retained = objects
    .map((object, index) => ({ object, score: scores[index] }))
    .sort((left, right) => right.score - left.score)
    .filter(entry => entry.score >= cutoff)
    .map(entry => entry.object)
  if (!retained.length)
    return {
      objects,
      note: `No candidate's metadata scored at least ${cutoff} for the intent. These are the original ADT matches; inspect them or try a different pattern or type filter.`
    }
  const hidden = objects.length - retained.length
  return {
    objects: retained,
    note:
      `Showing ${retained.length} of ${objects.length} ADT candidates that scored at least ${cutoff} for the intent, using object metadata only.` +
      (hidden
        ? ` ${hidden} lower-scored candidates are hidden; repeat the search without intent to see them.`
        : "")
  }
}
