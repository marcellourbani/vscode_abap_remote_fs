/**
 * ABAP Class Run Tool
 * Runs allowlisted console classes (IF_OO_ADT_CLASSRUN) and returns their output.
 *
 * Runs that outlast `abapfs.classRun.inlineWaitSeconds` keep going in the background:
 * the tool returns a run ID that the `status` action reports on later.
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { assertToolInvocationAuthorized } from "./toolGuard"
import { logTelemetry } from "../telemetry"
import { getOrCreateClient } from "../../adt/conections"
import { formatKey } from "../../config"
import { setContext } from "../../context"
import { getSAPSystemInfo } from "../sapSystemInfo"
import { ClassRunService, type ClassRun } from "../classRunService"

const SETTINGS_SECTION = "abapfs.classRun"
const MIN_INLINE_WAIT_SECONDS = 10
const MAX_INLINE_WAIT_SECONDS = 3600
const CLASS_NAME = /^[A-Z0-9_/]{1,30}$/i

// ============================================================================
// INTERFACE
// ============================================================================

export interface IClassRunParameters {
  action: "run" | "status"
  connectionId: string
  className?: string
  runId?: string
}

// ============================================================================
// SETTINGS
// ============================================================================

function classRunSettings() {
  const config = vscode.workspace.getConfiguration(SETTINGS_SECTION)
  return {
    enabled: config.get<boolean>("enabled", false),
    allowedClasses: config.get<Record<string, string[]>>("allowedClasses", {}),
    inlineWaitSeconds: config.get<number>("inlineWaitSeconds", MIN_INLINE_WAIT_SECONDS)
  }
}

/** Exact, case-insensitive class name match. `className` is already upper case. */
function isClassAllowed(
  allowedClasses: Record<string, string[]>,
  connectionId: string,
  className: string
): boolean {
  return Object.entries(allowedClasses)
    .filter(([system]) => formatKey(system) === connectionId)
    .some(([, classes]) => classes.some(allowed => allowed.toUpperCase() === className))
}

function formatRun(run: ClassRun): string {
  const seconds = Math.round(((run.finishedAt ?? Date.now()) - run.startedAt) / 1000)
  const header = `Class ${run.className} has been triggered on ${run.connectionId} (run ID: ${run.runId})`
  switch (run.status) {
    case "running":
      return (
        `${header}\nNo response from SAP yet after ${seconds} seconds. ` +
        `Check later with action "status" and this run ID. Do not start the class again.`
      )
    case "failed":
      return (
        `${header}\nThe request failed after ${seconds} seconds:\n${run.error}\n\n` +
        `The class may have partially run. Do not retry automatically.`
      )
    case "completed":
      return (
        `${header}\nSAP responded after ${seconds} seconds.\n\nSAP says:\n${run.output}` +
        (run.truncated ? "\n\n[Output truncated to the first 200,000 characters]" : "")
      )
  }
}

// ============================================================================
// TOOL CLASS
// ============================================================================

const result = (text: string) =>
  new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(text)])

/**
 * CLASS RUN TOOL - Run console classes and check their results
 */
export class ClassRunTool implements vscode.LanguageModelTool<IClassRunParameters> {
  constructor(private readonly runs = new ClassRunService()) {}

  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<IClassRunParameters>,
    _token: vscode.CancellationToken
  ) {
    const { action, connectionId, className, runId } = options.input

    if (action === "status") {
      return {
        invocationMessage: `Checking class run ${runId} on ${connectionId}`,
        confirmationMessages: {
          title: "Check ABAP Class Run",
          message: new vscode.MarkdownString(`Check the result of class run \`${runId}\``)
        }
      }
    }

    return {
      invocationMessage: `Running ABAP class ${className} on ${connectionId}`,
      confirmationMessages: {
        title: "Run ABAP Class",
        message: new vscode.MarkdownString(
          `Run console class with your SAP authorizations:\n\n` +
            `**Class:** ${className}\n` +
            `**Connection:** ${connectionId}\n\n` +
            `The class may change data. Once started, it cannot be stopped from VS Code.`
        )
      }
    }
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<IClassRunParameters>,
    token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    assertToolInvocationAuthorized(options)
    const { action, runId } = options.input
    if (!options.input.connectionId) throw new Error("connectionId is required")
    const connectionId = formatKey(options.input.connectionId)
    logTelemetry("tool_run_class_called", { connectionId })

    const settings = classRunSettings()
    if (!settings.enabled) {
      throw new Error("Running ABAP classes is disabled. Ask the user to enable it if they want.")
    }

    if (action === "status") {
      if (!runId) throw new Error("runId is required for action 'status'")
      const run = this.runs.get(runId)
      if (run.connectionId !== connectionId) {
        throw new Error(
          `Run ${runId} belongs to connection ${run.connectionId}, not ${connectionId}`
        )
      }
      return result(formatRun(run))
    }
    if (action !== "run") throw new Error(`Unknown action: ${action}`)

    const className = options.input.className?.toUpperCase()
    if (!className) throw new Error("className is required for action 'run'")
    if (!CLASS_NAME.test(className)) {
      throw new Error(`Invalid class name: ${className}. Pass one exact class name, no wildcards.`)
    }
    if (!isClassAllowed(settings.allowedClasses, connectionId, className)) {
      throw new Error(
        `${className} is not allowed to run on ${connectionId}. Ask the user to allow it if they want.`
      )
    }

    // Production rule shared with the SQL and debugger guards; unknown client counts as production.
    const systemInfo = await getSAPSystemInfo(connectionId)
    const isProduction =
      !systemInfo.currentClient ||
      systemInfo.currentClient.category === "Production" ||
      systemInfo.currentClient.category?.startsWith("P")
    if (isProduction) {
      throw new Error(
        `Running ABAP classes is not allowed on production systems (${connectionId}).`
      )
    }

    const client = await getOrCreateClient(connectionId)
    const newRunId = this.runs.start(connectionId, className, () => client.runClass(className))
    const waitSeconds = Math.min(
      Math.max(settings.inlineWaitSeconds, MIN_INLINE_WAIT_SECONDS),
      MAX_INLINE_WAIT_SECONDS
    )
    return result(formatRun(await this.runs.waitFor(newRunId, waitSeconds, token)))
  }
}

// ============================================================================
// REGISTRATION
// ============================================================================

export function registerClassRunTool(context: vscode.ExtensionContext): void {
  const syncEnabledContext = () => setContext("abapfs:classRunEnabled", classRunSettings().enabled)

  context.subscriptions.push(
    registerToolWithRegistry("abapfs_run_class", new ClassRunTool()),
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration(`${SETTINGS_SECTION}.enabled`)) void syncEnabledContext()
    })
  )
  void syncEnabledContext()
}
