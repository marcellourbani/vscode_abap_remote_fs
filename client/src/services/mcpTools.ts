/**
 * What the ABAP FS MCP server offers: the ABAP FS language model tools, MCP-only tools and
 * skills. How it is served (HTTP, sessions, protocol eras) lives in mcpServer.ts.
 */

import * as vscode from "vscode"
import { McpServer, fromJsonSchema, type JsonSchemaType } from "@modelcontextprotocol/server"
import type { SkillsExtension } from "@modelcontextprotocol/server/ext/skills"
import { toolRegistry } from "./lm-tools/toolRegistry"
import { createMcpAuthorizedOptions } from "./lm-tools/toolGuard"
import { getDiagnosticsForUri } from "./lm-tools/mcpGetDiagnosticsTool"

// ============================================================================
// TOOL INPUT SCHEMAS
// ============================================================================

const EMPTY_INPUT_SCHEMA: JsonSchemaType = { type: "object", properties: {} }

/**
 * Expose a tool's JSON Schema to MCP clients unchanged and validate calls against it.
 */
export function toolInputSchema(schema: object | undefined) {
  return fromJsonSchema<Record<string, unknown>>(
    (schema as JsonSchemaType | undefined) ?? EMPTY_INPUT_SCHEMA
  )
}

// ============================================================================
// DYNAMIC TOOL WRAPPER
// ============================================================================

// Tag used to identify ABAP FS tools
const ABAP_FS_TAG = "abap-fs"
const EDIT_TOOL_NAMES = new Set(["replace_string_in_abap_object"])

export function isMcpExposedTool(
  tool: { name: string; tags: readonly string[] },
  exposeEditTools: boolean
): boolean {
  if (!tool.tags.includes(ABAP_FS_TAG)) return false
  return exposeEditTools || !EDIT_TOOL_NAMES.has(tool.name)
}

/**
 * Create an MCP server that dynamically wraps all VS Code LM tools
 */
export function createMcpServer(skills: SkillsExtension | undefined): McpServer {
  const server = new McpServer({
    name: "abap-fs",
    version: "1.0.0"
  })

  // Get all registered LM tools and filter to only ABAP FS tools
  const exposeEditTools = vscode.workspace
    .getConfiguration("abapfs.mcpServer")
    .get<boolean>("exposeEditTool", true)
  const abapTools = vscode.lm.tools.filter(tool => isMcpExposedTool(tool, exposeEditTools))

  for (const tool of abapTools) {
    const toolName = tool.name
    const toolDescription = tool.description || `ABAP FS tool: ${toolName}`

    // Register each LM tool as an MCP tool
    server.registerTool(
      toolName,
      {
        title: toolName.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
        description: toolDescription,
        inputSchema: toolInputSchema(tool.inputSchema)
      },
      async args => {
        try {
          const tokenSource = new vscode.CancellationTokenSource()

          // Look up the tool instance from our shared registry so we can
          // call invoke() directly, bypassing vscode.lm.invokeTool() and
          // its prepareInvocation confirmation dialog pipeline.
          const registeredTool = toolRegistry.get(toolName)
          let result: vscode.LanguageModelToolResult

          if (registeredTool) {
            const authorizedOptions = createMcpAuthorizedOptions(args)
            const invokeResult = await registeredTool.invoke(
              authorizedOptions as vscode.LanguageModelToolInvocationOptions<any>,
              tokenSource.token
            )
            if (!invokeResult) {
              throw new Error(`Tool ${toolName} returned no result`)
            }
            result = invokeResult
          } else {
            result = await vscode.lm.invokeTool(
              toolName,
              { input: args, toolInvocationToken: undefined },
              tokenSource.token
            )
          }

          const textParts: string[] = []

          for await (const part of result.content) {
            if (part instanceof vscode.LanguageModelTextPart) {
              textParts.push(part.value)
            } else if (typeof part === "object" && part !== null && "value" in part) {
              const partWithValue = part as { value: unknown }
              if (typeof partWithValue.value === "string") {
                textParts.push(partWithValue.value)
              } else {
                textParts.push(JSON.stringify(partWithValue.value))
              }
            } else {
              textParts.push(JSON.stringify(part))
            }
          }

          const resultText = textParts.join("\n")

          return {
            content: [
              {
                type: "text" as const,
                text: resultText
              }
            ]
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error)

          return {
            content: [
              {
                type: "text" as const,
                text: `❌ Error invoking ${toolName}: ${errorMessage}`
              }
            ],
            isError: true
          }
        }
      }
    )
  }

  // ============================================================================
  // MCP-ONLY TOOLS (not available as VS Code LM tools)
  // ============================================================================

  // Get Diagnostics - returns syntax errors/warnings for a given ABAP file
  server.registerTool(
    "get_abap_diagnostics",
    {
      title: "Get ABAP Diagnostics",
      description:
        "Get syntax errors, warnings, and other diagnostics for an ABAP source file. " +
        "Returns all problems detected by the ABAP language server (syntax check results). " +
        "Optionally filter by source (abapfs or abaplint) and severity (error, warning, info, or hint). " +
        "Results are paged; use the returned resultId and nextStart to read subsequent pages. " +
        "Use this after editing code with replace_string_in_abap_object to verify there are no syntax errors. " +
        "Always call this after making code changes.\n\n" +
        "Prerequisite: Use abapfs_get_workspace_uri to get the fileUri.",
      inputSchema: fromJsonSchema<Parameters<typeof getDiagnosticsForUri>[0]>({
        type: "object",
        properties: {
          fileUri: {
            type: "string",
            description:
              "The full workspace URI of the ABAP source file. " +
              "Get this using abapfs_get_workspace_uri. Required when starting a new request."
          },
          source: {
            type: "string",
            enum: ["abapfs", "abaplint", "all"],
            description: "Filter by Diagnostic.source. Defaults to all sources."
          },
          severity: {
            type: "string",
            enum: ["error", "warning", "info", "hint", "all"],
            description: "Filter by VS Code diagnostic severity. Defaults to all severities."
          },
          resultId: {
            type: "string",
            description:
              "Continue reading a previously returned result. When paging, omit fileUri, source, and severity; the cached result retains the original file and filters."
          },
          resultStart: {
            type: "integer",
            minimum: 1,
            description: "One-based first result to return."
          },
          resultEnd: {
            type: "integer",
            minimum: 1,
            description: "One-based inclusive last result to return."
          }
        }
      })
    },
    async args => {
      try {
        const result = await getDiagnosticsForUri(args)

        return {
          content: [{ type: "text" as const, text: result }]
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error)
        return {
          content: [{ type: "text" as const, text: `❌ Error: ${errorMessage}` }],
          isError: true
        }
      }
    }
  )

  // Skills must be attached before the server connects to its transport
  skills?.attach(server)

  return server
}
