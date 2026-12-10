/**
 * ABAP Search Objects Tool - VSCode AI Integration
 *
 * Provides object search capabilities using the ABAP object searcher
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { funWindow as window } from "../funMessenger"
import { getSearchService } from "../abapSearchService"
import { abapUri } from "../../adt/conections"
import { formatKey } from "../../config"
import { rankObjectSearchResults } from "./rankObjectSearchResults"
import { logTelemetry } from "../telemetry"
import { assertToolInvocationAuthorized } from "./toolGuard"

// Tool parameter interface
export interface ISearchABAPObjectsParameters {
  pattern: string
  connectionId?: string
  types?: Array<
    | "FUNC"
    | "CLAS"
    | "TABL"
    | "PROG"
    | "INTF"
    | "DTEL"
    | "DDLS"
    | "DOMA"
    | "TTYP"
    | "ENQU"
    | "MSAG"
    | "FUGR"
    | "DEVC"
    | "TRAN"
    | "VIEW"
    | "SICF"
    | "WDYN"
    | "SPRX"
    | "XSLT"
    | "TRANSFORMATIONS"
    | "SUSH"
    | "SUSC"
    | "PINF"
    | "ENHC"
    | "ENHS"
    | "BADI"
    | "BADII"
    | "SAMC"
    | "SAPC"
    | "SFSW"
    | "SFBF"
    | "SFBS"
    | "JOBD"
    | "NROB"
    | "BDEF"
    | "SRVB"
    | "SUSO"
  >
  maxResults?: number
  intent?: string
}

function rejectUnboundedCustomObjectPattern(pattern: string): void {
  const normalizedPattern = pattern.trim().toUpperCase()
  if (normalizedPattern === "Z*" || normalizedPattern === "Y*") {
    throw new Error(
      `Wildcard pattern "${pattern}" is too broad. Searching only ${normalizedPattern[0]}* can return a truncated subset of custom objects. Use a more specific pattern, object type, or search term.`
    )
  }
}

/**
 * 🔍 SEARCH ABAP OBJECTS TOOL
 */
export class SearchABAPObjectsTool implements vscode.LanguageModelTool<ISearchABAPObjectsParameters> {
  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<ISearchABAPObjectsParameters>,
    _token: vscode.CancellationToken
  ) {
    const { pattern, types, maxResults, connectionId } = options.input

    const confirmationMessages = {
      title: "Search ABAP Objects",
      message: new vscode.MarkdownString(
        `Search SAP system for ABAP objects matching pattern: \`${pattern}\`` +
          (connectionId ? ` (connection: ${connectionId})` : "") +
          (types ? ` (types: ${types.join(", ")})` : " (all types)") +
          (maxResults ? ` (max ${maxResults} results)` : "")
      )
    }

    return {
      invocationMessage: `Searching ABAP objects: ${pattern}`,
      confirmationMessages
    }
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<ISearchABAPObjectsParameters>,
    token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    assertToolInvocationAuthorized(options)
    const { pattern, types, maxResults = 20, connectionId, intent } = options.input
    if (intent !== undefined && typeof intent !== "string")
      throw new Error("Search intent must be text.")
    logTelemetry("tool_search_abap_objects_called", { connectionId })
    rejectUnboundedCustomObjectPattern(pattern)

    try {
      let actualConnectionId = connectionId ? formatKey(connectionId) : undefined

      // If no connectionId provided, try to get from active editor
      if (!actualConnectionId) {
        const activeEditor = window.activeTextEditor
        if (!activeEditor || !abapUri(activeEditor.document.uri)) {
          throw new Error(
            "No active ABAP document and no connectionId provided. Please open an ABAP file or provide connectionId parameter."
          )
        }
        actualConnectionId = formatKey(activeEditor.document.uri.authority)
      }

      const searcher = getSearchService(actualConnectionId)

      // One extra result tells us whether more matches exist beyond maxResults
      const found = await searcher.searchObjects(pattern, types, maxResults + 1)

      if (!found || found.length === 0) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart(`No ABAP objects found matching pattern: ${pattern}`)
        ])
      }

      const hasMore = found.length > maxResults
      const objects = found.slice(0, maxResults)
      const ranked = await rankObjectSearchResults(objects, pattern, types, intent?.trim(), token)
      const capNote = hasMore
        ? `More than ${maxResults} objects match, so this list is incomplete. Narrow the pattern, add types, or raise maxResults.`
        : undefined
      // Format results for LLM with URI paths
      const results = ranked.objects.map(obj => ({
        name: obj.name,
        type: obj.type,
        description: obj.description || "",
        package: obj.package || "",
        uri: obj.uri || ""
      }))

      const resultText =
        `Found ${objects.length} ABAP objects matching "${pattern}":\n\n` +
        (capNote ? `${capNote}\n\n` : "") +
        (ranked.note ? `${ranked.note}\n\n` : "") +
        results
          .map(
            obj =>
              `• ${obj.name} (${obj.type})\n` +
              `  ${obj.description}\n` +
              `  Package: ${obj.package}\n` +
              `  URI: ${obj.uri}\n` +
              `  ADT: adt://${actualConnectionId}${obj.uri}`
          )
          .join("\n\n")

      return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(resultText)])
    } catch (error) {
      throw new Error(`Failed to search ABAP objects: ${String(error)}`)
    }
  }
}

/**
 * Register the Search Objects tool
 */
export function registerSearchObjectsTool(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_search_objects", new SearchABAPObjectsTool())
  )
}
