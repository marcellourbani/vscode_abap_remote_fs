import { analyse, inventoryKey } from "./analysis"
import type { UsageAnalysis } from "./types"

export interface UsageInstruction {
  key: string
  selection: "X" | "CLEAR"
}

// Validate the entire sheet before editing state. Descriptive export columns are never evidence.
export function parseUsageInstructions(
  matrix: unknown[][],
  state: UsageAnalysis
): UsageInstruction[] {
  const populated = matrix.filter(row => row.some(value => value != null && value !== ""))
  if (!populated.length) throw new Error("The workbook has no header row")
  const text = (value: unknown, row: number) => {
    if (value != null && typeof value === "object")
      throw new Error(`Unsupported formula or rich cell in row ${row}`)
    return String(value ?? "").trim()
  }
  const headers = populated[0].map(value => text(value, 1).replace(/[\s_]/g, "").toUpperCase())
  if (headers.some(value => !value) || new Set(headers).size !== headers.length)
    throw new Error("Blank or duplicate column headers")
  for (const name of ["SELECTED", "REPOSITORYKEY", "ANALYSISID"])
    if (!headers.includes(name))
      throw new Error(`Missing required column ${name}; use a new usage export`)
  const inventory = new Set(state.inventory.map(inventoryKey))
  const instructions = new Map<string, UsageInstruction["selection"]>()
  populated.slice(1).forEach((cells, index) => {
    const line = index + 2
    const values = cells.map(value => text(value, line))
    if (values.slice(headers.length).some(Boolean))
      throw new Error(`Unexpected columns in row ${line}`)
    const get = (name: string) => values[headers.indexOf(name)] || ""
    if (get("ANALYSISID") !== state.id)
      throw new Error(
        `Row ${line} belongs to a different analysis; export from the selected analysis`
      )
    const key = get("REPOSITORYKEY").toUpperCase()
    if (!inventory.has(key)) throw new Error(`Unknown repository key in row ${line}: ${key}`)
    const selected = get("SELECTED").toUpperCase()
    if (!["", "ALREADY MARKED AS USED", "X", "CLEAR"].includes(selected))
      throw new Error(`Invalid Selected value in row ${line}; use X, clear, or blank`)
    if (selected !== "X" && selected !== "CLEAR") return
    const previous = instructions.get(key)
    if (previous && previous !== selected) throw new Error(`Conflicting selections for ${key}`)
    instructions.set(key, selected)
  })
  return [...instructions].map(([key, selection]) => ({ key, selection }))
}

export function applyUsageInstructions(matrix: unknown[][], state: UsageAnalysis) {
  const instructions = parseUsageInstructions(matrix, state)
  if (state.run.status === "running")
    throw new Error("Pause the active analysis before uploading usage changes")
  const rows = new Map(
    analyse(state.inventory, state.observations, state.edges, state.manualOverrides).map(row => [
      row.key,
      row
    ])
  )
  const overrides = { ...state.manualOverrides }
  let marked = 0
  let cleared = 0
  let unchanged = 0
  // All X decisions are based on the same pre-upload snapshot, not spreadsheet row order.
  for (const { key, selection } of instructions) {
    if (selection === "X") {
      if (rows.get(key)!.status === "used") {
        unchanged++
        continue
      }
      overrides[key] = "used"
      marked++
    } else {
      if (overrides[key] === "unclear") {
        unchanged++
        continue
      }
      overrides[key] = "unclear"
      cleared++
    }
  }
  if (marked || cleared) {
    state.manualOverrides = overrides
    state.dependenciesDirty = true
    state.dependencyCheckpoint = undefined
    if (state.stages) delete state.stages.dependencies
    if (state.run.stage === "dependencies")
      state.run = { stage: "dependencies", status: "idle", completed: 0, elapsedMs: 0 }
  }
  return { marked, cleared, unchanged }
}
