import { afterEach, describe, expect, it, vi } from "vitest"
import * as fs from "fs/promises"
import * as os from "os"
import * as path from "path"
import * as ExcelJS from "exceljs"

const ui = vi.hoisted(() => ({ open: vi.fn(), info: vi.fn() }))
vi.mock("vscode", () => ({ window: { showOpenDialog: ui.open, showInformationMessage: ui.info } }))
vi.mock("../../config", () => ({ connectedRoots: vi.fn(() => new Map()) }))
vi.mock("../../adt/conections", () => ({ getOrCreateClient: vi.fn() }))
vi.mock("../abapSearchService", () => ({ getSearchService: vi.fn() }))
vi.mock("../lm-tools/shared", () => ({ getOptimalObjectURI: vi.fn() }))
vi.mock("./dependencyWorker", () => ({
  DependencyGraphWorker: class {
    async evaluate(value: UsageAnalysis & { previousUsed?: string[] }) {
      return usedInventoryKeys(
        value.inventory,
        value.observations,
        value.edges,
        value.previousUsed,
        value.manualOverrides
      )
    }
    async dispose() {}
  }
}))
import { analyse, usedInventoryKeys } from "./analysis"
import { UsageEngine } from "./engine"
import { exportRows, usageColumns } from "./exports"
import { readWorkbookMatrix } from "./imports"
import { applyUsageInstructions } from "./manualUsage"
import { RepositoryUsagePanel } from "./panel"
import { UsageStore } from "./store"
import { buildCsv, buildXlsx } from "../structuredDataExportService"
import type { UsageSap } from "./sap"
import type { UsageAnalysis } from "./types"

const roots: string[] = []
afterEach(async () => {
  vi.clearAllMocks()
  await Promise.all(roots.splice(0).map(root => fs.rm(root, { recursive: true, force: true })))
})
const key = (name: string) => `R3TR:PROG:${name}`
async function setup() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "usage-manual-"))
  roots.push(root)
  const store = new UsageStore(root)
  const { id } = await store.create("Example")
  const sap = {
    probe: vi.fn().mockResolvedValue(true),
    dependencies: vi.fn().mockResolvedValue({ edges: [], errors: [] })
  }
  const engine = new UsageEngine(store, sap as unknown as UsageSap)
  await store.update(id, value => {
    value.connectionId = "example"
    value.dependencyConnectionId = "example"
    value.inventory = ["A", "B", "C"].map(objectName => ({
      pgmid: "R3TR",
      objectType: "PROG",
      objectName,
      packageName: "ZPACKAGE"
    }))
    value.stages = {
      discovery: { status: "complete", elapsedMs: 0 },
      jobs: { status: "complete", elapsedMs: 0 }
    }
    value.observations = [
      { id: "job", source: "jobs", seeds: [key("A")], keys: [key("A")], reason: "Job" }
    ]
    value.edges = [{ caller: key("A"), dependency: key("B"), source: "Where-used" }]
    value.checks = { [`WUL:${key("B")}`]: { status: "complete", edgeCount: 1 } }
  })
  const matrix = (selection: string, name: string) => [
    ["Selected", "Repository Key", "Analysis ID"],
    [selection, key(name), id]
  ]
  return { root, store, engine, sap, id, matrix }
}
const rows = (value: UsageAnalysis) =>
  analyse(value.inventory, value.observations, value.edges, value.manualOverrides)

describe("manual usage persistence and dependency integration", () => {
  it.each(["xlsx", "csv"])(
    "round-trips actual %s exports with selections, reasons and stable identity",
    async extension => {
      const { root, store, id } = await setup()
      const value = await store.get(id)
      value.observations[0].date = "2026-12-01"
      value.observations[0].period = "2026-12"
      const values = exportRows(rows(value), id)
      expect(values.map(row => row.selected)).toEqual([
        "Already marked as used",
        "Already marked as used",
        ""
      ])
      values[0].selected = "clear"
      values[2].selected = "X"
      const file = path.join(root, `review.${extension}`)
      await fs.writeFile(
        file,
        extension === "csv" ? buildCsv(usageColumns, values) : await buildXlsx(usageColumns, values)
      )
      const { matrix } = await readWorkbookMatrix(file)
      expect(matrix[0][0]).toBe("Selected")
      expect(matrix[1][8]).toBe("2026-12-01")
      expect(matrix[1][9]).toBe("2026-12")
      expect(applyUsageInstructions(matrix, value)).toEqual({ marked: 1, cleared: 1, unchanged: 0 })
      expect(rows(value).map(row => row.status)).toEqual(["unclear", "unclear", "used"])
    }
  )

  it("rejects multi-sheet workbooks and formulas without applying any changes", async () => {
    const { root, store, id, matrix } = await setup()
    const value = await store.get(id)
    const before = structuredClone(value)
    const workbook = new ExcelJS.Workbook()
    workbook.addWorksheet("Review").addRows(matrix("X", "C"))
    workbook.addWorksheet("Other").addRow(["do not guess which sheet"])
    const file = path.join(root, "review.xlsx")
    await workbook.xlsx.writeFile(file)
    await expect(readWorkbookMatrix(file)).rejects.toThrow("exactly one")
    workbook.removeWorksheet("Other")
    workbook.worksheets[0].getCell("A2").value = { formula: '"X"', result: "X" }
    await workbook.xlsx.writeFile(file)
    const data = await readWorkbookMatrix(file)
    expect(() => applyUsageInstructions(data.matrix, value)).toThrow("Unsupported formula")
    expect(value).toEqual(before)
  })

  it("persists overrides across reloads and emits table rows after an edit", async () => {
    const { root, store, engine, id, matrix } = await setup()
    const publish = vi.fn()
    engine.on("rows", publish)
    await engine.edit(id, value => {
      applyUsageInstructions(matrix("X", "C"), value)
    })
    expect(publish).toHaveBeenCalledTimes(1)
    const reloaded = await new UsageStore(root).get(id)
    expect(reloaded.manualOverrides).toEqual({ [key("C")]: "used" })
    expect(rows(reloaded)[2].reasons).toContain("Manually marked as used by user")
    expect((await store.get(id)).dependenciesDirty).toBe(true)
  })

  it("restarts from evidence after clearing the only root rather than restoring a paused Used checkpoint", async () => {
    const { store, engine, sap, id, matrix } = await setup()
    await store.update(id, value => {
      value.run = { stage: "dependencies", status: "paused", completed: 3, elapsedMs: 10 }
      value.dependencyCheckpoint = {
        used: [key("A"), key("B")],
        frontier: [key("B")],
        pass: 3,
        history: []
      }
    })
    await engine.edit(id, value => {
      applyUsageInstructions(matrix("clear", "A"), value)
    })
    await engine.dependencies(id)
    const current = await store.get(id)
    expect(rows(current).every(row => row.status === "unclear")).toBe(true)
    expect(current.dependencyCheckpoint?.used).toEqual([])
    expect(current.dependenciesDirty).toBe(false)
    expect(current.edges).toHaveLength(1)
    expect(sap.dependencies.mock.calls.map(call => (call as unknown[])[1])).not.toContain(key("B"))
  })

  it("supports manual-only seeds and follows new relationships", async () => {
    const { store, engine, sap, id, matrix } = await setup()
    await store.update(id, value => {
      value.observations = []
      value.stages = { discovery: { status: "complete", elapsedMs: 0 } }
    })
    sap.dependencies.mockImplementation(async (_connection: string, target: string) => ({
      edges:
        target === key("C")
          ? [{ caller: key("C"), dependency: key("A"), source: "Object relations ENV" }]
          : [],
      errors: []
    }))
    await engine.edit(id, value => {
      applyUsageInstructions(matrix("X", "C"), value)
    })
    await engine.dependencies(id)
    const current = await store.get(id)
    expect(rows(current).map(row => row.status)).toEqual(["used", "used", "used"])
    expect(current.manualOverrides).toEqual({ [key("C")]: "used" })
    expect(current.run.status).toBe("complete")
  })

  it("keeps the rerun warning after failed dependency work", async () => {
    const { store, engine, sap, id, matrix } = await setup()
    await engine.edit(id, value => {
      applyUsageInstructions(matrix("X", "C"), value)
    })
    sap.probe.mockRejectedValue(new Error("Connection cancelled"))
    await expect(engine.dependencies(id)).rejects.toThrow("Connection cancelled")
    expect((await store.get(id)).dependenciesDirty).toBe(true)
  })

  it("rejects a concurrent editor holding the analysis lock without changing decisions", async () => {
    const { store, engine, id, matrix } = await setup()
    await store.lock(id)
    try {
      await expect(
        engine.edit(id, value => {
          applyUsageInstructions(matrix("X", "C"), value)
        })
      ).rejects.toThrow("already running")
      expect((await store.get(id)).manualOverrides).toBeUndefined()
    } finally {
      await store.unlock(id)
    }
  })
})

describe("usage upload panel routing", () => {
  async function panelFixture() {
    const setupValue = await setup()
    const postMessage = vi.fn().mockResolvedValue(true)
    const panel = Object.create(RepositoryUsagePanel.prototype) as {
      handle(message: Record<string, unknown>): Promise<void>
    }
    Object.assign(panel, {
      runtime: { store: setupValue.store, engine: setupValue.engine, ready: Promise.resolve() },
      selected: setupValue.id,
      disposed: false,
      panel: { webview: { postMessage } },
      enqueue: vi.fn()
    })
    return { ...setupValue, panel, postMessage }
  }
  it("applies to the captured analysis and offers a dependency rerun", async () => {
    const { root, store, id, matrix, panel } = await panelFixture()
    const file = path.join(root, "review.xlsx")
    const workbook = new ExcelJS.Workbook()
    workbook.addWorksheet("Review").addRows(matrix("X", "C"))
    await workbook.xlsx.writeFile(file)
    ui.open.mockResolvedValue([{ fsPath: file }])
    ui.info.mockResolvedValue(undefined)
    await panel.handle({ command: "uploadUsage", analysisId: id })
    expect((await store.get(id)).manualOverrides).toEqual({ [key("C")]: "used" })
    expect(ui.info).toHaveBeenCalledWith(
      expect.stringContaining("1 marked as used"),
      "Run Dependencies"
    )
  })
  it("runs dependencies only when the user chooses the summary action", async () => {
    const { root, engine, id, matrix, panel } = await panelFixture()
    const file = path.join(root, "review.csv")
    await fs.writeFile(
      file,
      matrix("X", "C")
        .map(row => row.join(","))
        .join("\n")
    )
    ui.open.mockResolvedValue([{ fsPath: file }])
    ui.info.mockResolvedValue("Run Dependencies")
    const dependencies = vi.spyOn(engine, "dependencies").mockResolvedValue(undefined)
    await panel.handle({ command: "uploadUsage", analysisId: id })
    expect(dependencies).toHaveBeenCalledExactlyOnceWith(id)
  })
  it("reports malformed uploads without persisting earlier valid rows", async () => {
    const { root, store, id, matrix, panel, postMessage } = await panelFixture()
    const before = await store.get(id)
    const file = path.join(root, "review.csv")
    await fs.writeFile(
      file,
      [...matrix("X", "C"), ["yes", key("B"), id]].map(row => row.join(",")).join("\n")
    )
    ui.open.mockResolvedValue([{ fsPath: file }])
    await panel.handle({ command: "uploadUsage", analysisId: id })
    expect(await store.get(id)).toEqual(before)
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        command: "error",
        message: expect.stringContaining("Invalid Selected")
      })
    )
  })
  it("cancelled file picker is a no-op", async () => {
    const { store, id, panel } = await panelFixture()
    const before = await store.get(id)
    ui.open.mockResolvedValue(undefined)
    await panel.handle({ command: "uploadUsage", analysisId: id })
    expect(await store.get(id)).toEqual(before)
    expect(ui.info).not.toHaveBeenCalled()
  })
  it("rejects a stale analysis action before opening a picker", async () => {
    const { panel, postMessage } = await panelFixture()
    await panel.handle({ command: "uploadUsage", analysisId: "other-analysis" })
    expect(ui.open).not.toHaveBeenCalled()
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        command: "error",
        message: expect.stringContaining("different analysis")
      })
    )
  })
})
