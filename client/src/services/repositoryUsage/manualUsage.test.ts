import { describe, expect, it } from "vitest"
import { analyse, objectKey, usedInventoryKeys } from "./analysis"
import { applyUsageInstructions, parseUsageInstructions } from "./manualUsage"
import { canRunDependencies, resetStage } from "./options"
import type { DependencyEdge, ManualUsageOverrides, Observation, UsageAnalysis } from "./types"

const key = (name: string, type = "PROG") => objectKey(type, name)
const headers = ["Selected", "Repository Key", "Analysis ID"]
const sheet = (...rows: unknown[][]) => [headers, ...rows]
const seed = (name: string): Observation => ({
  id: name,
  source: "jobs",
  keys: [key(name)],
  seeds: [key(name)],
  reason: "Background job"
})
const state = (): UsageAnalysis =>
  ({
    id: "example-analysis",
    inventory: ["A", "B", "C", "D"].map(objectName => ({
      pgmid: "R3TR",
      objectType: "PROG",
      objectName,
      packageName: "ZPACKAGE"
    })),
    observations: [seed("A")],
    edges: [],
    checks: {},
    inputs: [],
    issues: [],
    run: { stage: "dependencies", status: "complete", completed: 5, elapsedMs: 100 },
    stages: { dependencies: { status: "complete", elapsedMs: 100 } }
  }) as unknown as UsageAnalysis
const row = (selection: unknown, name = "B", id = "example-analysis") => [selection, key(name), id]
const statuses = (value: UsageAnalysis) =>
  analyse(value.inventory, value.observations, value.edges, value.manualOverrides).map(
    item => item.status
  )

describe("usage spreadsheet instructions", () => {
  it("marks only new X rows and leaves used reasons, blanks, informational and absent rows alone", () => {
    const value = state()
    value.manualOverrides = { [key("D")]: "unclear" }
    const observations = structuredClone(value.observations)
    expect(
      applyUsageInstructions(
        sheet(row("X", "A"), row(" x "), row("", "C"), row("Already marked as used", "D")),
        value
      )
    ).toEqual({ marked: 1, cleared: 0, unchanged: 1 })
    expect(value.manualOverrides).toEqual({ [key("B")]: "used", [key("D")]: "unclear" })
    expect(value.observations).toEqual(observations)
    expect(statuses(value)).toEqual(["used", "used", "unclear", "unclear"])
    expect(
      analyse(value.inventory, value.observations, [], value.manualOverrides)[1].reasons
    ).toEqual(["Manually marked as used by user"])
  })

  it("clear wins over evidence without deleting it, is idempotent, and X reverses it", () => {
    const value = state()
    const matrix = sheet(row(" cLeAr ", "A"))
    expect(applyUsageInstructions(matrix, value)).toEqual({ marked: 0, cleared: 1, unchanged: 0 })
    expect(statuses(value)[0]).toBe("unclear")
    expect(value.observations).toHaveLength(1)
    expect(
      analyse(value.inventory, value.observations, [], value.manualOverrides)[0].reasons
    ).toContain("Manually set to unclear by user")
    expect(applyUsageInstructions(matrix, value)).toEqual({ marked: 0, cleared: 0, unchanged: 1 })
    expect(applyUsageInstructions(sheet(row("X", "A")), value)).toEqual({
      marked: 1,
      cleared: 0,
      unchanged: 0
    })
    expect(statuses(value)[0]).toBe("used")
    expect(value.manualOverrides?.[key("A")]).toBe("used")
  })

  it("persists a clear even on an already unclear row to block later evidence", () => {
    const value = state()
    applyUsageInstructions(sheet(row("clear")), value)
    value.observations.push(seed("B"))
    expect(statuses(value)[1]).toBe("unclear")
  })

  it("invalidates paused checkpoints and progress while preserving costly relationship caches", () => {
    const value = state()
    value.run.status = "paused"
    value.dependencyCheckpoint = {
      used: [key("A"), key("B")],
      frontier: [key("B")],
      pass: 2,
      history: []
    }
    value.edges = [{ caller: key("A"), dependency: key("B"), source: "Where-used" }]
    value.checks = { [`WUL:${key("B")}`]: { status: "complete", edgeCount: 1 } }
    const caches = structuredClone({ edges: value.edges, checks: value.checks })
    applyUsageInstructions(sheet(row("clear", "A")), value)
    expect(value.dependencyCheckpoint).toBeUndefined()
    expect(value.stages?.dependencies).toBeUndefined()
    expect(value.run).toEqual({ stage: "dependencies", status: "idle", completed: 0, elapsedMs: 0 })
    expect(value.dependenciesDirty).toBe(true)
    expect({ edges: value.edges, checks: value.checks }).toEqual(caches)
    expect(statuses(value)).toEqual(["unclear", "unclear", "unclear", "unclear"])
  })

  it("does not invalidate checkpoints or replace overrides on no-op uploads", () => {
    const value = state()
    value.dependencyCheckpoint = { used: [key("A")], frontier: [], pass: 2, history: [] }
    const before = structuredClone(value)
    applyUsageInstructions(sheet(row("X", "A"), row("Already marked as used"), row("", "C")), value)
    expect(value).toEqual(before)
    applyUsageInstructions([headers], value)
    expect(value).toEqual(before)
  })

  it("does not reapply a stale Already marked as used value after a clear", () => {
    const value = state()
    applyUsageInstructions(sheet(row("clear", "A")), value)
    const before = structuredClone(value)
    applyUsageInstructions(sheet(row("Already marked as used", "A")), value)
    expect(value).toEqual(before)
  })

  it("uses one pre-upload status snapshot regardless of spreadsheet order", () => {
    const value = state()
    value.edges = [{ caller: key("A"), dependency: key("B"), source: "Where-used" }]
    const other = structuredClone(value)
    const instructions = [row("clear", "A"), row("X", "B")]
    const left = applyUsageInstructions(sheet(...instructions), value)
    const right = applyUsageInstructions(sheet(...instructions.reverse()), other)
    expect(left).toEqual(right)
    expect(value.manualOverrides).toEqual(other.manualOverrides)
    expect(value.manualOverrides).toEqual({ [key("A")]: "unclear" })
  })

  it("normalizes headers/keys/selections and permits reordered descriptive columns", () => {
    expect(
      parseUsageInstructions(
        [
          [" analysis_id ", "Reasons", "repository_key", " selected "],
          ["example-analysis", "not treated as evidence", " r3tr:prog:b ", " x "]
        ],
        state()
      )
    ).toEqual([{ key: key("B"), selection: "X" }])
  })

  it("coalesces identical duplicate instructions and ignores non-action duplicates", () => {
    expect(
      parseUsageInstructions(
        sheet(row("X"), row(" x "), row(""), row("Already marked as used")),
        state()
      )
    ).toEqual([{ key: key("B"), selection: "X" }])
  })

  it.each([
    ["missing headers", [["Repository Key"], [key("B")]], "Missing required column"],
    ["empty workbook", [], "no header row"],
    ["duplicate headers", [[...headers, "selected"]], "duplicate"],
    ["blank headers", [[...headers, ""]], "Blank"],
    ["wrong analysis", sheet(row("X", "B", "other-analysis")), "different analysis"],
    ["unknown key", sheet(row("X", "UNKNOWN")), "Unknown repository key"],
    ["blank key", sheet(["X", "", "example-analysis"]), "Unknown repository key"],
    ["missing identity on no-op", sheet(["", key("B"), ""]), "different analysis"],
    ["bad selection", sheet(row("yes")), "Invalid Selected"],
    ["boolean selection", sheet(row(true)), "Invalid Selected"],
    ["numeric selection", sheet(row(1)), "Invalid Selected"],
    ["formula cell", sheet(row({ formula: '"X"', result: "X" })), "Unsupported formula"],
    ["rich cell", sheet(row({ richText: [{ text: "X" }] })), "Unsupported formula"],
    ["extra populated cells", sheet([...row("X"), "oops"]), "Unexpected columns"],
    ["conflicting duplicates", sheet(row("X"), row("clear")), "Conflicting selections"]
  ])(
    "rejects %s atomically even after an otherwise valid instruction",
    (_name, matrix, message) => {
      const value = state()
      const before = structuredClone(value)
      expect(() => applyUsageInstructions(matrix as unknown[][], value)).toThrow(message as string)
      expect(value).toEqual(before)
    }
  )

  it("validates all rows before applying an earlier valid instruction", () => {
    const value = state()
    const before = structuredClone(value)
    expect(() => applyUsageInstructions(sheet(row("X"), row("garbage", "C")), value)).toThrow(
      "Invalid Selected"
    )
    expect(value).toEqual(before)
  })

  it("rejects uploads during an active stage without state mutation", () => {
    const value = state()
    value.run.status = "running"
    const before = structuredClone(value)
    expect(() => applyUsageInstructions(sheet(row("X")), value)).toThrow("Pause")
    expect(value).toEqual(before)
  })

  it("distinguishes same-named repository types and function modules", () => {
    const value = state()
    value.inventory.push(
      { pgmid: "R3TR", objectType: "DTEL", objectName: "B", packageName: "ZPACKAGE" },
      { pgmid: "LIMU", objectType: "FUNC", objectName: "B", packageName: "ZPACKAGE" }
    )
    applyUsageInstructions(
      sheet(["X", key("B", "DTEL"), value.id], ["clear", key("B", "FUNC"), value.id]),
      value
    )
    expect(value.manualOverrides).toEqual({
      [key("B", "DTEL")]: "used",
      [key("B", "FUNC")]: "unclear"
    })
    expect(statuses(value)[1]).toBe("unclear")
  })

  it("allows manual-only and all-cleared recalculation; resets preserve overrides except discovery", () => {
    for (const stage of ["jobs", "st03n", "dependencies", "discovery"] as const) {
      const value = state()
      value.observations = []
      expect(canRunDependencies(value)).toBe(false)
      applyUsageInstructions(sheet(row("X")), value)
      expect(canRunDependencies(value)).toBe(true)
      resetStage(value, stage)
      expect(value.manualOverrides).toEqual(
        stage === "discovery" ? undefined : { [key("B")]: "used" }
      )
    }
    const value = state()
    applyUsageInstructions(sheet(row("clear", "A")), value)
    expect(canRunDependencies(value)).toBe(true)
  })
})

describe("manual usage graph semantics", () => {
  const edges: DependencyEdge[] = [
    { caller: key("A"), dependency: key("B"), source: "Where-used" },
    { caller: key("B"), dependency: key("C"), source: "Object relations ENV" },
    { caller: key("C"), dependency: key("B"), source: "Where-used" }
  ]
  const evaluate = (overrides: ManualUsageOverrides, observations = [seed("A")]) => {
    const value = state()
    const rows = analyse(value.inventory, observations, edges, overrides)
    const used = usedInventoryKeys(value.inventory, observations, edges, undefined, overrides)
    expect(rows.filter(row => row.status === "used").map(row => row.key)).toEqual(used)
    return rows
  }

  it("drops the entire orphan cycle after its only root is cleared", () => {
    expect(evaluate({}).map(row => row.status)).toEqual(["used", "used", "used", "unclear"])
    expect(evaluate({ [key("A")]: "unclear" }).every(row => row.status === "unclear")).toBe(true)
  })
  it("blocks an unclear intermediary and does not propagate through it", () => {
    const rows = evaluate({ [key("B")]: "unclear" })
    expect(rows.map(row => row.status)).toEqual(["used", "unclear", "unclear", "unclear"])
    expect(rows[1].reasons).toEqual(["Manually set to unclear by user"])
    expect(rows[2].reasons).toEqual([])
  })
  it("retains descendants with independent evidence even when their old root is cleared", () => {
    expect(
      evaluate({ [key("A")]: "unclear" }, [seed("A"), seed("C")]).map(row => row.status)
    ).toEqual(["unclear", "used", "used", "unclear"])
  })
  it("seeds a manual root without observations and retains a manually used descendant", () => {
    expect(evaluate({ [key("A")]: "used" }, []).map(row => row.status)).toEqual([
      "used",
      "used",
      "used",
      "unclear"
    ])
    expect(evaluate({ [key("A")]: "unclear", [key("C")]: "used" }).map(row => row.status)).toEqual([
      "unclear",
      "used",
      "used",
      "unclear"
    ])
  })
  it("reassesses a real report/data-element/domain chain while preserving an independent root", () => {
    const value = state()
    value.inventory = [
      { pgmid: "R3TR", objectType: "PROG", objectName: "A", packageName: "ZPACKAGE" },
      { pgmid: "R3TR", objectType: "DTEL", objectName: "Z_ELEMENT", packageName: "ZPACKAGE" },
      { pgmid: "R3TR", objectType: "DOMA", objectName: "Z_DOMAIN", packageName: "ZPACKAGE" }
    ]
    value.edges = [
      { caller: key("A"), dependency: key("Z_ELEMENT", "DTEL"), source: "Where-used" },
      {
        caller: key("Z_ELEMENT", "DTEL"),
        dependency: key("Z_DOMAIN", "DOMA"),
        source: "Object relations ENV"
      }
    ]
    expect(statuses(value)).toEqual(["used", "used", "used"])
    applyUsageInstructions(sheet(row("clear", "A")), value)
    expect(statuses(value)).toEqual(["unclear", "unclear", "unclear"])
    applyUsageInstructions(sheet(["X", key("Z_ELEMENT", "DTEL"), value.id]), value)
    expect(statuses(value)).toEqual(["unclear", "used", "used"])
    applyUsageInstructions(sheet(["clear", key("Z_DOMAIN", "DOMA"), value.id]), value)
    expect(statuses(value)).toEqual(["unclear", "used", "unclear"])
  })
  it("filters blocked stale previousUsed entries in incremental passes", () => {
    const value = state()
    expect(
      usedInventoryKeys(value.inventory, [], edges, [key("A")], { [key("A")]: "unclear" })
    ).toEqual([])
  })
  it("respects scope and ignores out-of-inventory manual seeds", () => {
    const value = state()
    expect(
      usedInventoryKeys(
        value.inventory,
        [],
        [{ caller: key("OUTSIDE"), dependency: key("B"), source: "Where-used" }],
        undefined,
        { [key("OUTSIDE")]: "used" }
      )
    ).toEqual([])
  })
  it("converges to the same result as fresh analysis for every override combination in a cyclic diamond", () => {
    const value = state()
    const graph = [
      ...edges,
      { caller: key("A"), dependency: key("D"), source: "Where-used" },
      { caller: key("D"), dependency: key("C"), source: "Where-used" }
    ]
    const keys = value.inventory.map(item => key(item.objectName))
    for (let combination = 0; combination < 81; combination++) {
      const overrides: ManualUsageOverrides = {}
      let digits = combination
      for (const item of keys) {
        const choice = digits % 3
        if (choice) overrides[item] = choice === 1 ? "used" : "unclear"
        digits = Math.floor(digits / 3)
      }
      let previous: string[] = []
      for (let pass = 0; pass < 5; pass++)
        previous = usedInventoryKeys(
          value.inventory,
          value.observations,
          graph,
          previous,
          overrides
        )
      const fresh = usedInventoryKeys(
        value.inventory,
        value.observations,
        graph,
        undefined,
        overrides
      )
      expect(previous, JSON.stringify(overrides)).toEqual(fresh)
      expect(
        analyse(value.inventory, value.observations, graph, overrides)
          .filter(row => row.status === "used")
          .map(row => row.key)
      ).toEqual(fresh)
    }
  })
  it("does not mutate evidence, edges, inventory, overrides or legacy states", () => {
    const value = state()
    const before = structuredClone(value)
    const overrides: ManualUsageOverrides = { [key("A")]: "unclear" }
    analyse(value.inventory, value.observations, edges, overrides)
    usedInventoryKeys(value.inventory, value.observations, edges, undefined, overrides)
    expect(value).toEqual(before)
    expect(overrides).toEqual({ [key("A")]: "unclear" })
    expect(analyse(value.inventory, value.observations, edges)).toEqual(evaluate({}))
  })
})
