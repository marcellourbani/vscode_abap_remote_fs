import { describe, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"

/**
 * Tests for mcpTools.ts: which tools the MCP server exposes and how their input schemas
 * are advertised and validated.
 */

vi.mock("vscode", () => ({
  workspace: { getConfiguration: () => ({ get: (_key: string, fallback: unknown) => fallback }) },
  lm: { tools: [], invokeTool: vi.fn() },
  CancellationTokenSource: vi.fn(),
  LanguageModelTextPart: class {}
}))
vi.mock("./lm-tools/toolRegistry", () => ({ toolRegistry: { get: vi.fn() } }))
vi.mock("./lm-tools/toolGuard", () => ({ createMcpAuthorizedOptions: vi.fn() }))
vi.mock("./lm-tools/mcpGetDiagnosticsTool", () => ({ getDiagnosticsForUri: vi.fn() }))

import { isMcpExposedTool, toolInputSchema } from "./mcpTools"

describe("isMcpExposedTool", () => {
  const edit = { name: "replace_string_in_abap_object", tags: ["abap-fs"] }
  const read = { name: "abapfs_get_object_source", tags: ["abap-fs"] }

  it("only exposes ABAP FS tools", () => {
    expect(isMcpExposedTool({ name: "other_tool", tags: ["other"] }, true)).toBe(false)
    expect(isMcpExposedTool(read, true)).toBe(true)
  })

  it("exposes the edit tool only when allowed", () => {
    expect(isMcpExposedTool(edit, true)).toBe(true)
    expect(isMcpExposedTool(edit, false)).toBe(false)
    expect(isMcpExposedTool(read, false)).toBe(true)
  })
})

describe("toolInputSchema", () => {
  const advertised = (schema: ReturnType<typeof toolInputSchema>) =>
    schema["~standard"].jsonSchema.input({ target: "draft-2020-12" })
  const validate = (schema: ReturnType<typeof toolInputSchema>, value: unknown) =>
    schema["~standard"].validate(value) as { value?: unknown; issues?: unknown[] }

  it("advertises the tool's JSON Schema unchanged", () => {
    const original = {
      type: "object",
      properties: {
        name: { type: "string", description: "A name field" },
        count: { type: "integer", minimum: 1 },
        color: { type: "string", enum: ["red", "green"] }
      },
      required: ["name"]
    }
    expect(advertised(toolInputSchema(original))).toEqual(original)
  })

  it("validates calls against the schema", () => {
    const schema = toolInputSchema({
      type: "object",
      properties: { name: { type: "string" }, count: { type: "integer", minimum: 1 } },
      required: ["name"]
    })
    expect(validate(schema, { name: "Alice", count: 2 }).value).toEqual({ name: "Alice", count: 2 })
    expect(validate(schema, { count: 2 }).issues).toBeDefined()
    expect(validate(schema, { name: "Bob", count: 0 }).issues).toBeDefined()
  })

  it("falls back to an empty object schema when a tool declares none", () => {
    const schema = toolInputSchema(undefined)
    expect(advertised(schema)).toEqual({ type: "object", properties: {} })
    expect(validate(schema, {}).value).toEqual({})
  })

  it("accepts every ABAP FS tool schema contributed in package.json", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("../../../package.json", import.meta.url), "utf8")
    ) as { contributes: { languageModelTools: { tags?: string[]; inputSchema?: object }[] } }
    const tools = manifest.contributes.languageModelTools.filter(tool =>
      tool.tags?.includes("abap-fs")
    )
    expect(tools.length).toBeGreaterThan(0)
    for (const tool of tools) {
      expect(advertised(toolInputSchema(tool.inputSchema))).toEqual(tool.inputSchema)
    }
  })
})
