/**
 * Skills over MCP (SEP-2640) for the ABAP FS MCP server.
 *
 * Skills are served straight from the packaged client/dist/media/skills folder, the same files
 * VS Code reads through `chatSkills`, so there is no second copy to maintain. A skill is
 * published when it is listed in MCP_EXPOSED_SKILLS and enabled in abapfs.skills.enabledSkills.
 * Everything in a published skill's folder is served (SKILL.md plus any references or scripts).
 */
import * as path from "path"
import {
  SkillsExtension,
  type SkillCatalog,
  type SkillFiles
} from "@modelcontextprotocol/server/ext/skills"
import { nodeSkillFiles } from "@modelcontextprotocol/server/ext/skills/node"
import { log } from "../lib"
import { getSkillSettings } from "./skillRegistry"

/**
 * Skills published to MCP clients, by name. Each name is a folder directly under
 * client/dist/media/skills and must match its SKILL.md frontmatter `name`.
 */
export const MCP_EXPOSED_SKILLS: ReadonlySet<string> = new Set([
  "abap-code-review-helper",
  "abap-code-writing",
  "abap-performance-ecc",
  "abap-performance-hana",
  "abap-research",
  "adt-api-discovery",
  "clean-abap",
  "sap-background-jobs",
  "sap-customizing",
  "sap-data-workbook",
  "sap-system-personality-report"
])

/** Same rule Copilot chat uses: a skill is on unless it is explicitly switched off. */
export function isSkillEnabled(name: string): boolean {
  return getSkillSettings().enabledSkills[name] !== false
}

/**
 * Restricts a skills storage adapter to the skills `isPublished` accepts. It is asked on every
 * call, so a catalog reload picks up settings changes, and reads stop the moment a skill is off.
 */
export function publishedSkillFiles(
  files: SkillFiles,
  isPublished: (skill: string) => boolean
): SkillFiles {
  const skillOf = (filePath: string) => filePath.split("/")[0]
  return {
    async list(dir) {
      if (dir) return isPublished(skillOf(dir)) ? files.list(dir) : []
      return (await files.list(dir)).filter(entry => isPublished(entry.name))
    },
    async read(filePath) {
      if (!isPublished(skillOf(filePath))) throw new Error(`Skill not published: ${filePath}`)
      return files.read(filePath)
    }
  }
}

export function mcpSkillsRoot(extensionPath: string): string {
  return path.join(extensionPath, "client", "dist", "media", "skills")
}

/**
 * Builds the skills catalog for the MCP server, or undefined when nothing is exposed or the
 * catalog cannot be built (the server then runs without skills rather than not at all).
 */
export async function loadMcpSkills(
  skillsRoot: string,
  isEnabled: (skill: string) => boolean,
  exposed: ReadonlySet<string> = MCP_EXPOSED_SKILLS
): Promise<SkillCatalog | undefined> {
  if (exposed.size === 0) return undefined

  try {
    const isPublished = (skill: string) => exposed.has(skill) && isEnabled(skill)
    const catalog = await SkillsExtension.load(
      publishedSkillFiles(nodeSkillFiles(skillsRoot), isPublished),
      { onWarning: warning => log(`MCP skills: ${warning.path}: ${warning.message}`) }
    )
    const published = catalog.entries.map(entry => entry.frontmatter.name)
    log(`MCP skills published: ${published.join(", ") || "none"}`)
    return catalog
  } catch (error) {
    log(`MCP skills unavailable: ${error instanceof Error ? error.message : String(error)}`)
    return undefined
  }
}
