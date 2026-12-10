/**
 * Shared plumbing for tools that use System One to keep only the candidates that match an
 * intent: the per-feature settings, and scoring candidates in batches with one yes/no
 * question each.
 *
 * Scoring never throws. Any failure, timeout, cancellation or incomplete answer returns
 * `undefined`, so a caller can fall back to its unranked results.
 */

import type { CancellationToken } from "vscode"
import { getConfig } from "../../config"
import { log } from "../../lib"
import type { DecisionEngine } from "./backend"
import { askSystemOne } from "./systemOneService"
import type { SystemOneEntry, SystemOneNoulQuestion } from "./types"

export type SystemOneFeature = "search" | "findUsages" | "searchSource"

const defaultCutoff = 0.5

export interface SystemOneFeatureSettings {
  readonly engine: DecisionEngine
  readonly cutoff: number
}

/** Returns undefined while the feature is Off, so callers make no model request. */
export function readSystemOneFeature(
  feature: SystemOneFeature
): SystemOneFeatureSettings | undefined {
  const engine = getConfig().get<Record<string, unknown>>("systemOne.features")?.[feature]
  if (engine !== "jev" && engine !== "laya") return undefined
  const configured = getConfig().get<Record<string, unknown>>("systemOne.cutoffs")?.[feature]
  const cutoff =
    typeof configured === "number" && configured >= 0 && configured <= 1
      ? configured
      : defaultCutoff
  return { engine, cutoff }
}

export interface ScoreCandidatesOptions<T> {
  readonly feature: SystemOneFeature
  readonly engine: DecisionEngine
  /** What every question shares, such as the intent. Per-candidate evidence belongs in the question. */
  readonly state: SystemOneEntry
  readonly candidates: readonly T[]
  readonly batchSize: number
  /** Budget for all batches together. */
  readonly timeoutMs: number
  readonly token: CancellationToken
  question(candidate: T): SystemOneNoulQuestion
  label(candidate: T): string
}

/** Scores aligned with `candidates`, each from 0 to 1, or undefined when any of them is missing. */
export async function scoreSystemOneCandidates<T>(
  options: ScoreCandidatesOptions<T>
): Promise<number[] | undefined> {
  const { feature, engine, candidates, batchSize, token } = options
  if (!candidates.length || token.isCancellationRequested) return undefined
  try {
    const controller = new AbortController()
    const cancellation = token.onCancellationRequested(() => controller.abort())
    const deadline = Date.now() + options.timeoutMs
    const timer = setTimeout(() => controller.abort(), options.timeoutMs)
    try {
      const scores: number[] = []
      let model = ""
      for (let offset = 0; offset < candidates.length; offset += batchSize) {
        const timeoutMs = deadline - Date.now()
        if (timeoutMs <= 0 || controller.signal.aborted) return undefined
        const batch = candidates.slice(offset, offset + batchSize)
        const questions: Record<string, SystemOneNoulQuestion> = {}
        for (const [index, candidate] of batch.entries())
          questions[`candidate_${index}`] = options.question(candidate)
        log.debug(`[systemOne] ${engine} called with ${batch.length} questions for ${feature}`)
        const result = await askSystemOne(
          engine,
          { state: options.state, questions },
          { signal: controller.signal, timeoutMs, maxRetries: 0 }
        )
        log.debug(`[systemOne] ${engine} returned ${result.status} for ${feature}`)
        if (result.status !== "success" || controller.signal.aborted) return undefined
        const { answers, usage } = result.response
        model = result.response.model
        if (usage.truncated || (usage.stateTokensDropped ?? 0) > 0) return undefined
        for (const index of batch.keys()) {
          const score = answers[`candidate_${index}`]?.noul
          if (score === undefined || !Number.isFinite(score) || score < 0 || score > 1)
            return undefined
          scores.push(score)
        }
      }
      log.debug(
        `[systemOne] ${engine} ${model} ${feature} scores: ` +
          candidates
            .map((candidate, i) => `${options.label(candidate)}=${scores[i].toFixed(2)}`)
            .join(", ")
      )
      return scores
    } finally {
      clearTimeout(timer)
      cancellation.dispose()
    }
  } catch {
    return undefined
  }
}
