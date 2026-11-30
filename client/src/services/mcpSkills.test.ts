import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import * as path from "node:path"
import { memorySkillFiles } from "@modelcontextprotocol/server/ext/skills"

const configured = vi.hoisted(() => ({ enabledSkills: {} as Record<string, boolean> }))
vi.mock("vscode", () => ({
  workspace: { getConfiguration: () => ({ get: () => configured.enabledSkills }) }
}))
vi.mock("../lib", () => ({ log: vi.fn() }))

import { log } from "../lib"
import { GENERAL_SKILL_REGISTRY } from "./skillRegistry"
import {
  MCP_EXPOSED_SKILLS,
  isSkillEnabled,
  loadMcpSkills,
  mcpSkillsRoot,
  publishedSkillFiles
} from "./mcpSkills"

// Source copy of the folder the build ships as client/dist/media/skills
const SKILLS_SOURCE = fileURLToPath(new URL("../../media/skills", import.meta.url))

const skillMd = (name: string) => `---\nname: ${name}\ndescription: ${name} skill\n---\n# ${name}\n`
const names = (entries: { name: string }[]) => entries.map(entry => entry.name).sort()

beforeEach(() => {
  configured.enabledSkills = {}
})

describe("publishedSkillFiles", () => {
  const published = new Set(["alpha"])
  const files = publishedSkillFiles(
    memorySkillFiles({
      "alpha/SKILL.md": skillMd("alpha"),
      "alpha/references/GUIDE.md": "guide",
      "beta/SKILL.md": skillMd("beta")
    }),
    skill => published.has(skill)
  )

  it("lists only published skills at the root", async () => {
    expect(names(await files.list(""))).toEqual(["alpha"])
    expect(await files.list("beta")).toEqual([])
  })

  it("serves everything inside a published skill", async () => {
    expect(names(await files.list("alpha"))).toEqual(["SKILL.md", "references"])
    expect(new TextDecoder().decode(await files.read("alpha/references/GUIDE.md"))).toBe("guide")
  })

  it("refuses reads outside published skills, re-checking on every call", async () => {
    await expect(files.read("beta/SKILL.md")).rejects.toThrow("not published")
    published.delete("alpha")
    await expect(files.read("alpha/SKILL.md")).rejects.toThrow("not published")
    published.add("alpha")
  })
})

describe("isSkillEnabled", () => {
  it("treats skills as enabled unless switched off, like Copilot chat", () => {
    configured.enabledSkills = { "clean-abap": false }
    expect(isSkillEnabled("clean-abap")).toBe(false)
    expect(isSkillEnabled("abap-research")).toBe(true)
  })
})

describe("loadMcpSkills", () => {
  const root = mkdtempSync(path.join(tmpdir(), "mcp-skills-"))
  const writeSkill = (name: string, extra: Record<string, string> = {}) => {
    for (const [file, content] of Object.entries({ "SKILL.md": skillMd(name), ...extra })) {
      mkdirSync(path.dirname(path.join(root, name, file)), { recursive: true })
      writeFileSync(path.join(root, name, file), content)
    }
  }
  writeSkill("alpha", { "references/GUIDE.md": "# Guide", "scripts/check.sh": "echo ok" })
  writeSkill("beta")
  writeSkill("gamma")
  afterAll(() => rmSync(root, { recursive: true, force: true }))

  it("serves skills from the packaged client/dist/media/skills folder", () => {
    expect(mcpSkillsRoot("/extension")).toBe(
      path.join("/extension", "client", "dist", "media", "skills")
    )
  })

  it("publishes nothing when no skill is exposed", async () => {
    expect(await loadMcpSkills(root, () => true, new Set())).toBeUndefined()
  })

  it("publishes exposed, enabled skills with all their supporting files", async () => {
    const catalog = await loadMcpSkills(root, skill => skill !== "beta", new Set(["alpha", "beta"]))
    expect(catalog?.entries.map(entry => entry.uri)).toEqual(["skill://alpha/SKILL.md"])
    const resources = catalog?.entries[0].resources
    if (!Array.isArray(resources)) throw new Error("expected a listed resource manifest")
    expect(resources.map(resource => resource.uri).sort()).toEqual([
      "skill://alpha/SKILL.md",
      "skill://alpha/references/GUIDE.md",
      "skill://alpha/scripts/check.sh"
    ])
  })

  it("follows enable/disable changes on reload", async () => {
    const enabled = new Set(["alpha"])
    const catalog = await loadMcpSkills(
      root,
      skill => enabled.has(skill),
      new Set(["alpha", "beta"])
    )
    enabled.add("beta")
    enabled.delete("alpha")
    const changes = await catalog!.reload()
    expect(changes.listChanged).toBe(true)
    expect(catalog!.entries.map(entry => entry.uri)).toEqual(["skill://beta/SKILL.md"])
  })
})

describe("MCP_EXPOSED_SKILLS", () => {
  it("only lists general skills, so each has an enable/disable switch", () => {
    const registered = new Map(GENERAL_SKILL_REGISTRY.map(skill => [skill.id, skill.path]))
    for (const name of MCP_EXPOSED_SKILLS) {
      expect(registered.get(name)).toBe(`skills/${name}/SKILL.md`)
    }
  })

  it("keeps repository workflow skills out", () => {
    expect(MCP_EXPOSED_SKILLS.has("repository-workflow")).toBe(false)
    expect(MCP_EXPOSED_SKILLS.has("repository-assisted-apply")).toBe(false)
  })

  it("publishes every listed skill from the packaged folder", async () => {
    vi.mocked(log).mockClear()
    const catalog = await loadMcpSkills(SKILLS_SOURCE, () => true)
    expect(catalog?.entries.map(entry => entry.frontmatter.name).sort()).toEqual(
      [...MCP_EXPOSED_SKILLS].sort()
    )
    const warnings = vi
      .mocked(log)
      .mock.calls.filter(([message]) => String(message).startsWith("MCP skills: "))
    expect(warnings).toEqual([])
  })
})
