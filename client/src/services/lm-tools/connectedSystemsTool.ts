/**
 * Connected Systems Tool
 * LM tool to list all currently connected SAP systems in VS Code
 *
 * This is especially useful for MCP clients (Cursor, Claude Code, etc.) that
 * cannot see VS Code's workspace and need to discover available connection IDs.
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { assertToolInvocationAuthorized } from "./toolGuard"
import { logTelemetry } from "../telemetry"
import { connectedRoots } from "../../config"

// ============================================================================
// INTERFACE
// ============================================================================

// No input parameters needed - this tool just lists what's connected
export interface IConnectedSystemsParameters {
  // Empty - no parameters required
}

// ============================================================================
// TOOL CLASS
// ============================================================================

/**
 * 🔗 CONNECTED SYSTEMS TOOL
 * Lists all SAP systems currently connected in VS Code.
 * Returns connection IDs that can be used with other ABAP FS tools.
 */
export class ConnectedSystemsTool implements vscode.LanguageModelTool<IConnectedSystemsParameters> {
  async prepareInvocation(
    _options: vscode.LanguageModelToolInvocationPrepareOptions<IConnectedSystemsParameters>,
    _token: vscode.CancellationToken
  ) {
    const confirmationMessages = {
      title: "Get Connected SAP Systems",
      message: new vscode.MarkdownString("List SAP systems currently connected in VS Code")
    }
    return {
      invocationMessage: "Getting list of connected SAP systems...",
      confirmationMessages
    }
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<IConnectedSystemsParameters>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    assertToolInvocationAuthorized(options)
    logTelemetry("tool_get_connected_systems_called")
    try {
      const roots = connectedRoots()
      const connectionIds = Array.from(roots.keys())

      if (connectionIds.length === 0) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart(
            'No SAP systems are currently connected. User needs to connect first using "ABAP FS: Connect to an SAP system" command.'
          )
        ])
      }

      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Connected SAP systems: ${connectionIds.join(", ")}`)
      ])
    } catch (error: unknown) {
      const errorMsg = error instanceof Error ? error.message : String(error)
      throw new Error(`Failed to get connected systems: ${errorMsg}`)
    }
  }
}

// ============================================================================
// REGISTRATION
// ============================================================================

export function registerConnectedSystemsTool(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_get_connected_systems", new ConnectedSystemsTool())
  )
}
