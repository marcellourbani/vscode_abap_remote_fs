/**
 * ABAP Search Object Lines Tool
 * Search for text within ABAP object source code
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { funWindow as window } from "../funMessenger"
import { getSearchService } from "../abapSearchService"
import { abapUri, getOrCreateClient } from "../../adt/conections"
import { logTelemetry } from "../telemetry"
import {
  getOptimalObjectURI,
  resolveCorrectURI,
  getObjectEnhancements,
  getTableTypeFromDD,
  getTableStructureFromDD
} from "./shared"
import { assertToolInvocationAuthorized } from "./toolGuard"
import { rankSourceMatches, type SourceMatch } from "./rankSourceMatches"

// ============================================================================
// INTERFACE
// ============================================================================

export interface ISearchABAPObjectLinesParameters {
  objectName: string
  searchTerm: string
  contextLines?: number
  connectionId?: string
  isRegexp?: boolean
  maxObjects?: number
  intent?: string
}

interface MatchBlock extends SourceMatch {
  kind: "base" | "enhancement"
  text: string
}

interface ObjectResult {
  header: string
  groups: { title?: (count: number) => string; blocks: MatchBlock[] }[]
  footer: string
}

type ResultPart = string | ObjectResult

function renderObjectResult(result: ObjectResult, kept: Set<MatchBlock>): string {
  const groups = result.groups
    .map(group => ({ title: group.title, blocks: group.blocks.filter(block => kept.has(block)) }))
    .filter(group => group.blocks.length > 0)
  if (!groups.length) return ""
  return (
    result.header +
    groups
      .map(
        group => (group.title?.(group.blocks.length) ?? "") + group.blocks.map(b => b.text).join("")
      )
      .join("") +
    result.footer
  )
}

function rejectUnboundedCustomObjectPattern(objectName: string): void {
  const normalizedObjectName = objectName.trim().toUpperCase()
  if (normalizedObjectName === "Z*" || normalizedObjectName === "Y*") {
    throw new Error(
      `Wildcard object pattern "${objectName}" is too broad. Searching only ${normalizedObjectName[0]}* can scan a truncated subset of custom objects. Use a more specific object pattern.`
    )
  }
}

// ============================================================================
// LOCAL HELPER FUNCTIONS (unique implementation using getObjectEnhancements)
// ============================================================================

async function getCompleteTableStructure(
  connectionId: string,
  objectName: string,
  objectUri: string
): Promise<string> {
  try {
    const client = await getOrCreateClient(connectionId)

    const mainTableURI = getOptimalObjectURI("TABL/TA", objectUri)
    let mainStructure = ""

    try {
      mainStructure = await client.getObjectSource(mainTableURI)
    } catch (mainError) {
      const resolvedUri = await resolveCorrectURI(objectUri, connectionId)
      const finalUri = getOptimalObjectURI("TABL/TA", resolvedUri)
      try {
        mainStructure = await client.getObjectSource(finalUri)
      } catch (finalError) {
        // Fallback to DD query
        try {
          const tableFields = await getTableStructureFromDD(client, objectName)
          if (tableFields) {
            mainStructure = tableFields
          } else {
            return `Could not retrieve table structure for ${objectName}: ${finalError}`
          }
        } catch (ddError) {
          return `Could not retrieve table structure for ${objectName}: ${ddError}`
        }
      }
    }

    let allAppendStructures = ""

    try {
      const enhancementResult = await getObjectEnhancements(objectUri, connectionId, true)
      if (enhancementResult.hasEnhancements) {
        for (const enhancement of enhancementResult.enhancements) {
          if (enhancement.code) {
            allAppendStructures += `\nAPPEND STRUCTURE: ${enhancement.name}\n`
            allAppendStructures += enhancement.code
            allAppendStructures += `\n`
          }
        }
      }
    } catch (appendError) {
      // Append structures are optional
    }

    let completeStructure = `Complete Table Structure for ${objectName} (SE11-like, includes ALL append structures):\n`
    completeStructure += ` Main: ${mainStructure ? "present" : "missing"} | Appends: ${allAppendStructures ? "present" : "none"}\n\n`

    if (mainStructure) {
      completeStructure += `MAIN TABLE STRUCTURE:\n`
      completeStructure += mainStructure
      completeStructure += `\n`
    }

    if (allAppendStructures) {
      completeStructure += `\nAPPEND STRUCTURES:\n`
      completeStructure += allAppendStructures
    }

    return completeStructure
  } catch (error) {
    return `Could not retrieve complete table structure for ${objectName}: ${error}`
  }
}

// ============================================================================
// TOOL CLASS
// ============================================================================

export class SearchABAPObjectLinesTool implements vscode.LanguageModelTool<ISearchABAPObjectLinesParameters> {
  private contextBlock(
    object: { name: string; type: string },
    lines: string[],
    lineNumber: number,
    contextLines: number,
    label: string,
    kind: MatchBlock["kind"],
    fence: string
  ): MatchBlock {
    const start = Math.max(0, lineNumber - contextLines)
    const end = Math.min(lines.length - 1, lineNumber + contextLines)
    const code = lines
      .slice(start, end + 1)
      .map((line, offset) => `${start + offset === lineNumber ? "> " : "  "}${line}`)
      .join("\n")
    return {
      kind,
      object: object.name,
      type: object.type,
      location: label,
      code,
      text: `${label}:\n\`\`\`${fence}\n${code}\n\`\`\`\n\n`
    }
  }

  private searchInLine(line: string, searchTerm: string, isRegexp: boolean): boolean {
    if (isRegexp) {
      try {
        const regex = new RegExp(searchTerm, "i")
        return regex.test(line)
      } catch (error) {
        return line.toUpperCase().includes(searchTerm.toUpperCase())
      }
    } else {
      return line.toUpperCase().includes(searchTerm.toUpperCase())
    }
  }

  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<ISearchABAPObjectLinesParameters>,
    _token: vscode.CancellationToken
  ) {
    const {
      objectName,
      searchTerm,
      contextLines = 3,
      connectionId,
      isRegexp = false,
      maxObjects = 1
    } = options.input

    const confirmationMessages = {
      title: "Search ABAP Object Lines",
      message: new vscode.MarkdownString(
        `Search for \`${searchTerm}\` in ABAP object: \`${objectName}\` (with ${Math.min(contextLines, 10)} context lines)` +
          (isRegexp ? " **[REGEX]**" : "") +
          (maxObjects > 1 ? ` **[MAX ${maxObjects} OBJECTS]**` : "") +
          (connectionId ? ` (connection: ${connectionId})` : "")
      )
    }

    return {
      invocationMessage:
        maxObjects > 1
          ? `Searching for "${searchTerm}" in up to ${maxObjects} objects matching ${objectName}`
          : `Searching for "${searchTerm}" in ${objectName}`,
      confirmationMessages
    }
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<ISearchABAPObjectLinesParameters>,
    token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    assertToolInvocationAuthorized(options)
    let {
      objectName,
      searchTerm,
      contextLines = 3,
      connectionId,
      isRegexp = false,
      maxObjects = 1,
      intent
    } = options.input
    if (intent !== undefined && typeof intent !== "string")
      throw new Error("Search intent must be text.")
    if (contextLines > 10) contextLines = 10
    logTelemetry("tool_search_abap_object_lines_called", { connectionId })
    rejectUnboundedCustomObjectPattern(objectName)

    if (connectionId) {
      connectionId = connectionId.toLowerCase()
    }

    if (maxObjects < 1 || maxObjects > 100) {
      maxObjects = Math.max(1, Math.min(100, maxObjects))
    }

    try {
      let actualConnectionId = connectionId

      if (!actualConnectionId) {
        const activeEditor = window.activeTextEditor
        if (!activeEditor || !abapUri(activeEditor.document.uri)) {
          throw new Error(
            "No active ABAP document and no connectionId provided. Please open an ABAP file or provide connectionId parameter."
          )
        }
        actualConnectionId = activeEditor.document.uri.authority
      }

      const searcher = getSearchService(actualConnectionId)
      const searchResults = await searcher.searchObjects(objectName, undefined, maxObjects)

      if (!searchResults || searchResults.length === 0) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart(`Could not find ABAP object(s): ${objectName}.`)
        ])
      }

      const parts: ResultPart[] = []
      let totalObjectsSearched = 0
      let totalMatches = 0
      let totalEnhancementMatches = 0

      for (const objectInfo of searchResults) {
        totalObjectsSearched++

        if (!objectInfo.uri) {
          parts.push(`Object ${objectInfo.name}: Could not get URI, skipping.\n\n`)
          continue
        }

        try {
          if (
            objectInfo.type === "TABL/TA" ||
            objectInfo.type === "TABL" ||
            objectInfo.type === "TABL/DT" ||
            objectInfo.type === "TABL/DS" ||
            objectInfo.type === "TTYP/DA" ||
            objectInfo.type === "TTYP"
          ) {
            try {
              const client = await getOrCreateClient(actualConnectionId)

              let completeStructure = ""

              if (objectInfo.type === "TTYP/DA" || objectInfo.type === "TTYP") {
                const tableTypeInfo = await getTableTypeFromDD(client, objectInfo.name)
                if (tableTypeInfo) {
                  completeStructure =
                    `Complete Structure for ${objectInfo.name} (Table Type from DD40L/DD40T):\n\n` +
                    tableTypeInfo
                }
              } else {
                completeStructure = await getCompleteTableStructure(
                  actualConnectionId,
                  objectInfo.name,
                  objectInfo.uri
                )
              }

              const lines = completeStructure.split("\n")
              const matches: Array<{ lineNumber: number; line: string }> = []

              for (let i = 0; i < lines.length; i++) {
                const line = lines[i]
                if (this.searchInLine(line, searchTerm, isRegexp)) {
                  matches.push({ lineNumber: i, line: line })
                }
              }

              if (matches.length > 0) {
                parts.push({
                  header: `\n## ${objectInfo.name} (Complete Table Structure)\n\n`,
                  groups: [
                    {
                      blocks: matches.map(match =>
                        this.contextBlock(
                          objectInfo,
                          lines,
                          match.lineNumber,
                          contextLines,
                          `Line ${match.lineNumber + 1}`,
                          "base",
                          ""
                        )
                      )
                    }
                  ],
                  footer:
                    `Search covered: Main table + ALL append structures (${lines.length} lines)\n` +
                    `Custom field discovery: ${searchTerm.toLowerCase().startsWith("z") || searchTerm.toLowerCase().startsWith("y") ? "custom field search enabled" : "standard search"}\n\n`
                })
              }

              continue
            } catch (tableError) {
              // Fall through to standard search
            }
          }

          const client = await getOrCreateClient(actualConnectionId)

          let sourceContent = ""
          let uriUsed = ""

          const optimalUri = getOptimalObjectURI(objectInfo.type, objectInfo.uri)

          try {
            sourceContent = await client.getObjectSource(optimalUri)
            uriUsed = optimalUri
          } catch (optimizedError) {
            if (optimalUri !== objectInfo.uri) {
              try {
                sourceContent = await client.getObjectSource(objectInfo.uri)
                uriUsed = objectInfo.uri
              } catch (originalError) {
                const resolvedUri = await resolveCorrectURI(objectInfo.uri, actualConnectionId)
                const finalUri = getOptimalObjectURI(objectInfo.type, resolvedUri)

                try {
                  sourceContent = await client.getObjectSource(finalUri)
                  uriUsed = finalUri
                } catch (finalError) {
                  parts.push(
                    `Object ${objectInfo.name}: Could not get source content. Last error: ${finalError}\n\n`
                  )
                  continue
                }
              }
            } else {
              const resolvedUri = await resolveCorrectURI(objectInfo.uri, actualConnectionId)
              const finalUri = getOptimalObjectURI(objectInfo.type, resolvedUri)

              try {
                sourceContent = await client.getObjectSource(finalUri)
                uriUsed = finalUri
              } catch (finalError) {
                parts.push(`Object ${objectInfo.name}: Could not get source content.\n\n`)
                continue
              }
            }
          }

          if (!sourceContent) {
            parts.push(`Object ${objectInfo.name}: Source content is empty.\n\n`)
            continue
          }

          const lines = sourceContent.split("\n")
          const matches: Array<{ lineNumber: number; line: string }> = []

          for (let i = 0; i < lines.length; i++) {
            const line = lines[i]
            if (this.searchInLine(line, searchTerm, isRegexp)) {
              matches.push({ lineNumber: i, line: line })
            }
          }

          const baseBlocks = matches.map(match =>
            this.contextBlock(
              objectInfo,
              lines,
              match.lineNumber,
              contextLines,
              `Line ${match.lineNumber + 1}`,
              "base",
              "abap"
            )
          )
          const enhancementBlocks: MatchBlock[] = []
          try {
            const enhancementResult = await getObjectEnhancements(uriUsed, actualConnectionId, true)
            if (enhancementResult.hasEnhancements) {
              for (const enhancement of enhancementResult.enhancements) {
                if (!enhancement.code || !enhancement.uri) continue
                const enhLines = enhancement.code.split("\n")
                for (let i = 0; i < enhLines.length; i++) {
                  if (this.searchInLine(enhLines[i], searchTerm, isRegexp))
                    enhancementBlocks.push(
                      this.contextBlock(
                        objectInfo,
                        enhLines,
                        i,
                        contextLines,
                        `Enhancement ${enhancement.name} - Line ${i + 1}`,
                        "enhancement",
                        "abap"
                      )
                    )
                }
              }
            }
          } catch (enhSearchError) {
            // Enhancement search is optional
          }

          if (baseBlocks.length > 0 || enhancementBlocks.length > 0) {
            parts.push({
              header: `\n## ${objectInfo.name} (${objectInfo.type})\n\n`,
              groups: [
                { title: count => `Base Source Matches (${count}):\n\n`, blocks: baseBlocks },
                {
                  title: count => `Enhancement Matches (${count}):\n\n`,
                  blocks: enhancementBlocks
                }
              ],
              footer: `URI: ${uriUsed} (${lines.length} lines total)\n\n`
            })
          }
        } catch (objectError) {
          parts.push(`Object ${objectInfo.name}: Error during search - ${objectError}\n\n`)
          continue
        }
      }

      const objectResults = parts.filter((part): part is ObjectResult => typeof part !== "string")
      const ranked = await rankSourceMatches(
        objectResults.flatMap(result => result.groups.flatMap(group => group.blocks)),
        searchTerm,
        isRegexp,
        intent?.trim(),
        token
      )
      const kept = new Set(ranked.matches)
      totalMatches = ranked.matches.filter(block => block.kind === "base").length
      totalEnhancementMatches = ranked.matches.length - totalMatches
      const allResultsText = parts
        .map(part => (typeof part === "string" ? part : renderObjectResult(part, kept)))
        .join("")

      if (totalMatches === 0 && totalEnhancementMatches === 0) {
        let noMatchesMessage = `No matches for "${searchTerm}" in ${totalObjectsSearched} object(s) matching: ${objectName}`

        if (maxObjects > 1 && searchResults.length > 0) {
          noMatchesMessage += `\n\nObjects searched:\n`
          for (const obj of searchResults.slice(0, totalObjectsSearched)) {
            noMatchesMessage += `• ${obj.name} (${obj.type})\n`
          }
        }

        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart(noMatchesMessage)
        ])
      }

      const grandTotal = totalMatches + totalEnhancementMatches

      let objectListSection = ""
      if (maxObjects > 1 && searchResults.length > 0) {
        objectListSection = `\nObjects searched:\n`
        for (const obj of searchResults.slice(0, totalObjectsSearched)) {
          objectListSection += `• ${obj.name} (${obj.type})\n`
        }
        objectListSection += "\n"
      }

      const resultHeader =
        maxObjects > 1
          ? `Found ${grandTotal} matches for "${searchTerm}" across ${totalObjectsSearched} objects matching ${objectName}:\n` +
            `Objects: ${totalObjectsSearched}/${searchResults.length} | Base: ${totalMatches} | Enhancement: ${totalEnhancementMatches}\n\n`
          : `Found ${grandTotal} matches for "${searchTerm}" in ${objectName}:\n` +
            `Base: ${totalMatches} | Enhancement: ${totalEnhancementMatches}\n\n`

      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(
          resultHeader +
            (ranked.note ? `${ranked.note}\n\n` : "") +
            allResultsText +
            objectListSection
        )
      ])
    } catch (error) {
      throw new Error(`Failed to search lines in ABAP object: ${String(error)}`)
    }
  }
}

// ============================================================================
// REGISTRATION
// ============================================================================

export function registerSearchObjectLinesTool(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_search_object_source", new SearchABAPObjectLinesTool())
  )
}
