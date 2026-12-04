/**
 * Check Test Data Tool
 * Pre-flight: resolves every case's data specs against a system before a real test run
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { logTelemetry } from "../telemetry"
import { assertToolInvocationAuthorized } from "./toolGuard"
import { formatKey } from "../../config"
import { getTestFolder } from "../testing/config"
import { checkTestData } from "../testing/check-fixtures"

export interface ICheckTestDataParameters {
  program: string
  connectionId: string
  tcIds?: string[]
}

export class CheckTestDataTool implements vscode.LanguageModelTool<ICheckTestDataParameters> {
  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<ICheckTestDataParameters>,
    _token: vscode.CancellationToken
  ) {
    const { program, connectionId, tcIds } = options.input
    const confirmationMessages = {
      title: "Check Test Data",
      message: new vscode.MarkdownString(
        `Check test data readiness for program: \`${program}\` (connection: \`${connectionId}\`)` +
          (tcIds?.length
            ? ` (${tcIds.length} test case(s): ${tcIds.slice(0, 10).join(", ")})`
            : " (all test cases)")
      )
    }
    return {
      invocationMessage: `Checking test data readiness for ${program} on ${connectionId}`,
      confirmationMessages
    }
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<ICheckTestDataParameters>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    assertToolInvocationAuthorized(options)
    logTelemetry("tool_check_test_data_called")

    const testFolder = getTestFolder()
    if (!testFolder) {
      throw new Error(
        'No SAP testing folder configured. Ask the user to run "ABAP FS: Enable SAP UI Testing Features".'
      )
    }
    const connectionId = formatKey(options.input.connectionId)
    const result = await checkTestData(
      testFolder,
      options.input.program,
      connectionId,
      options.input.tcIds
    )
    const lines = [
      options.input.tcIds ? `Scope: selected cases — ${options.input.tcIds.join(", ")}` : "",
      result.total === 0
        ? "No managed .data.md sidecars found in scope (a missing test-cases directory means zero managed sidecars). Inline specs do not require managed data; their inline values were not validated by this check."
        : "",
      ...result.skippedUnmanaged.map(
        id =>
          `SKIPPED (unmanaged)  ${id} — no .data.md sidecar; inline values were not validated and this ID is not counted as passed.`
      ),
      ...result.failures.map(f => `FAIL  ${f.tcId}\n        ${f.message}`),
      ...result.distinctViolations.map(v => `DISTINCT VIOLATION  ${v.tcId}\n        ${v.message}`),
      `\n${result.passed}/${result.total} managed sidecar(s) resolvable on ${connectionId}. Breakdown:`,
      `  - prepared from data.json cache (sql/seeded): ${result.cached.length}` +
        (result.cached.length ? ` — ${result.cached.join(", ")}` : ""),
      `  - no cache needed (static/generated only, would pass on any system): ${result.noCacheNeeded.length}` +
        (result.noCacheNeeded.length ? ` — ${result.noCacheNeeded.join(", ")}` : ""),
      `  - resolved from a TESTDATA_* env pin, NOT a data.json: ${result.envPinned.length}` +
        (result.envPinned.length ? ` — ${result.envPinned.join(", ")}` : ""),
      `  - SEED PENDING (deferred — seeded precondition not produced yet; resolve after its viaTcId spec runs): ${result.seedPending.length}` +
        (result.seedPending.length ? ` — ${result.seedPending.join(", ")}` : ""),
      `  - FAILED: ${result.failures.length}` +
        (result.failures.length ? ` — ${result.failures.map(f => f.tcId).join(", ")}` : ""),
      result.distinctViolations.length
        ? `\nDISTINCT: ${result.distinctViolations.length} case(s) have keys that must differ but resolved to the same value — re-resolve them in prepare-data.`
        : "",
      ...result.shadowWarnings.map(
        w => `WARNING (cache shadows spec)  ${w.tcId}\n        ${w.message}`
      ),
      result.cached.length === 0 && result.noCacheNeeded.length > 0
        ? "\nNote: a high 'resolvable' count here does NOT mean data was prepared — the passing cases above need no per-system cache. Only the 'prepared from data.json cache' count reflects real data preparation."
        : ""
    ].filter(Boolean)
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(lines.join("\n"))])
  }
}

export function registerCheckTestDataTool(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_check_test_data", new CheckTestDataTool())
  )
}
