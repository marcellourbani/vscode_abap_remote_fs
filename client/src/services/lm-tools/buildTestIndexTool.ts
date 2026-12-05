/**
 * Build Test Index Tool
 * Validates every test case and rebuilds the program's _index.md and _index.docx
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { logTelemetry } from "../telemetry"
import { assertToolInvocationAuthorized } from "./toolGuard"
import { getTestFolder } from "../testing/config"
import { buildTestIndex } from "../testing/build-index"
import { buildTestIndexDocx } from "../testing/build-index-docx"
import { type TestingWorkflowOverride, workflowBypassNotice } from "./testingWorkflowOverride"

export interface IBuildTestIndexParameters extends TestingWorkflowOverride {
  program: string
  sourceSnapshot?: string
  reviewerConfirmation?: string
}

/**
 * The exact sentence required in `reviewerConfirmation` by default before the index
 * will build. Explicit workflow overrides skip this certification, source snapshot
 * validation and SE16N workflow requirements, not case-format validation.
 * This is a behavioral gate, not a data field: the tool does nothing with
 * the value except verify the model actually typed it, which it can only truthfully do
 * AFTER it has delegated to the sap-test-plan-reviewer agent and received a PASS. It is
 * the cheapest reliable way to stop the reviewer step from being silently skipped.
 */
const REQUIRED_REVIEWER_CONFIRMATION = "I called the reviewer agent and it passed all test cases"

function normalizeConfirmation(value: string | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ").replace(/[.]+$/, "").toLowerCase()
}

export class BuildTestIndexTool implements vscode.LanguageModelTool<IBuildTestIndexParameters> {
  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<IBuildTestIndexParameters>,
    _token: vscode.CancellationToken
  ) {
    const { program, sourceSnapshot, skipWorkflowValidation } = options.input
    const confirmationMessages = {
      title: "Build Test Index",
      message: new vscode.MarkdownString(
        `Rebuild test-case index for program: \`${program}\`` +
          (sourceSnapshot ? ` (source snapshot: \`${sourceSnapshot.slice(0, 200)}\`)` : "") +
          (skipWorkflowValidation ? " (workflow validation bypassed)" : "")
      )
    }
    return { invocationMessage: `Rebuilding test-case index for ${program}`, confirmationMessages }
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<IBuildTestIndexParameters>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    assertToolInvocationAuthorized(options)
    logTelemetry("tool_build_test_index_called")

    const bypassNotice = workflowBypassNotice(
      options.input,
      "reviewer confirmation, source snapshot validation and SQL/mixed se16nTables requirements"
    )
    const testFolder = getTestFolder()
    if (!testFolder) {
      throw new Error(
        'No SAP testing folder configured. Ask the user to run "ABAP FS: Enable SAP UI Testing Features".'
      )
    }

    if (
      !bypassNotice &&
      normalizeConfirmation(options.input.reviewerConfirmation) !==
        normalizeConfirmation(REQUIRED_REVIEWER_CONFIRMATION)
    ) {
      throw new Error(
        "abapfs_build_test_index is blocked: the mandatory 'reviewerConfirmation' field was " +
          "missing or did not match. Before building the index you MUST delegate the plan " +
          "to the sap-test-plan-reviewer agent and get a PASS. Only then, re-call this tool " +
          `passing reviewerConfirmation exactly as: "${REQUIRED_REVIEWER_CONFIRMATION}".`
      )
    }

    const result = await buildTestIndex(
      testFolder,
      options.input.program,
      options.input.sourceSnapshot,
      { skipWorkflowValidation: !!bypassNotice }
    )
    const docxPath = await buildTestIndexDocx(testFolder, options.input.program)
    const lines = [
      ...(bypassNotice ? [bypassNotice] : []),
      `Wrote ${result.indexPath}`,
      `Wrote ${docxPath}`,
      `Recorded analyzedOn: ${result.analyzedOn || "not certified"}${bypassNotice && result.analyzedOn ? " (historical; not revalidated)" : ""}`,
      `Recorded sourceSnapshot: ${result.sourceSnapshot || "none"}${bypassNotice ? " (not verified by this rebuild)" : ""}`,
      `${result.caseCount} case(s) — runnable: ${result.counts.runnable}, manual: ${result.counts.manual}, blocked: ${result.counts.blocked}, runnable-elsewhere: ${result.counts.elsewhere}`,
      ...result.warnings.map(w => `WARNING: ${w}`)
    ]
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(lines.join("\n"))])
  }
}

export function registerBuildTestIndexTool(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_build_test_index", new BuildTestIndexTool())
  )
}
