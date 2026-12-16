/**
 * Class Run Service
 * Tracks ABAP console class executions started by the class-run LM tool.
 *
 * A run is the pending ADT request, not an SAP background job: it lives in
 * memory for the extension lifetime and is never retried or restarted.
 */

import { randomUUID } from "crypto"
import { isAdtError, isHttpError } from "abap-adt-api"
import type { CancellationToken } from "vscode"
import { caughtToString } from "../lib"

const RESULT_LIFETIME_MS = 90 * 60 * 1000
const MAX_PENDING_RUNS = 10
const MAX_FINISHED_RUNS = 20
const MAX_OUTPUT_CHARS = 200_000
const MAX_ERROR_BODY_CHARS = 2_000

// ============================================================================
// INTERFACES
// ============================================================================

export type ClassRunStatus = "running" | "completed" | "failed"

export interface ClassRun {
  runId: string
  connectionId: string
  className: string
  status: ClassRunStatus
  /** Epoch milliseconds */
  startedAt: number
  /** Epoch milliseconds, set once the run completed or failed */
  finishedAt?: number
  output?: string
  truncated?: boolean
  error?: string
}

interface RunRecord {
  run: ClassRun
  settled: Promise<void>
}

// ============================================================================
// SERVICE
// ============================================================================

export class ClassRunService {
  private readonly records = new Map<string, RunRecord>()

  /** Starts the execution once and returns its run ID immediately. */
  start(connectionId: string, className: string, execute: () => Promise<string>): string {
    this.prune()
    const pending = [...this.records.values()].filter(r => r.run.status === "running").length
    if (pending >= MAX_PENDING_RUNS) {
      throw new Error(
        `${MAX_PENDING_RUNS} class runs are still pending. Check their status before starting another.`
      )
    }

    const run: ClassRun = {
      runId: randomUUID(),
      connectionId,
      className,
      status: "running",
      startedAt: Date.now()
    }
    const record: RunRecord = { run, settled: Promise.resolve() }
    record.settled = execute().then(
      output => this.finish(record, { status: "completed", ...truncate(output) }),
      error => this.finish(record, { status: "failed", error: describeError(error) })
    )
    this.records.set(run.runId, record)
    return run.runId
  }

  /** Returns a snapshot of the run. Never starts or retries an execution. */
  get(runId: string): ClassRun {
    this.prune()
    const record = this.records.get(runId)
    if (!record) {
      throw new Error(
        `Class run ${runId} not found. It expired or VS Code was reloaded; the class may still have run.`
      )
    }
    return { ...record.run }
  }

  /** Waits up to `seconds` for the run to finish. Cancelling stops waiting, not the execution. */
  async waitFor(runId: string, seconds: number, token: CancellationToken): Promise<ClassRun> {
    const record = this.records.get(runId)
    if (!record || record.run.status !== "running") return this.get(runId)

    let timer: ReturnType<typeof setTimeout> | undefined
    let cancellation: { dispose(): void } | undefined
    const stopWaiting = new Promise<void>(resolve => {
      timer = setTimeout(resolve, seconds * 1000)
      cancellation = token.onCancellationRequested(resolve)
    })
    try {
      await Promise.race([record.settled, stopWaiting])
    } finally {
      clearTimeout(timer)
      cancellation?.dispose()
    }
    return this.get(runId)
  }

  private finish(record: RunRecord, result: Partial<ClassRun>): void {
    Object.assign(record.run, result, { finishedAt: Date.now() })
    this.prune()
  }

  /** Drops expired results and the oldest finished runs over the limit. Pending runs are kept. */
  private prune(): void {
    const finished = [...this.records.values()]
      .map(record => record.run)
      .filter((run): run is ClassRun & { finishedAt: number } => run.finishedAt !== undefined)
      .sort((a, b) => a.finishedAt - b.finishedAt)
    const excess = finished.length - MAX_FINISHED_RUNS
    finished.forEach((run, index) => {
      if (index < excess || Date.now() - run.finishedAt >= RESULT_LIFETIME_MS) {
        this.records.delete(run.runId)
      }
    })
  }
}

function truncate(output: string): Pick<ClassRun, "output" | "truncated"> {
  return output.length > MAX_OUTPUT_CHARS
    ? { output: output.slice(0, MAX_OUTPUT_CHARS), truncated: true }
    : { output }
}

/** SAP's error text with the HTTP status, so the AI can tell why the run failed. */
function describeError(error: unknown): string {
  const message = caughtToString(error)
  if (isAdtError(error)) return `HTTP ${error.err}: ${error.localizedMessage || message}`
  if (isHttpError(error)) {
    const body = error.response?.body?.trim()
    return `HTTP ${error.status}: ${message}${body ? `\n${body.slice(0, MAX_ERROR_BODY_CHARS)}` : ""}`
  }
  return message
}
