/**
 * Verify Test Data Usage Tool
 * Cross-checks the data keys a spec references against those its data spec declares
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { logTelemetry } from "../telemetry"
import { assertToolInvocationAuthorized } from "./toolGuard"
import { getTestFolder } from "../testing/config"
import { verifyTestDataUsage } from "../testing/verify-test-data"
import { type TestingWorkflowOverride, workflowBypassNotice } from "./testingWorkflowOverride"

export interface IVerifyTestDataUsageParameters extends TestingWorkflowOverride {
  program: string
  tcId: string
}

export class VerifyTestDataUsageTool implements vscode.LanguageModelTool<IVerifyTestDataUsageParameters> {
  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<IVerifyTestDataUsageParameters>,
    _token: vscode.CancellationToken
  ) {
    const { program, tcId } = options.input
    const confirmationMessages = {
      title: "Verify Test Data Usage",
      message: new vscode.MarkdownString(
        `Check data keys and SE16N table coverage of test case \`${tcId}\` for program \`${program}\``
      )
    }
    return {
      invocationMessage: `Checking ${tcId} data keys and SE16N table coverage`,
      confirmationMessages
    }
  }

  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<IVerifyTestDataUsageParameters>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    assertToolInvocationAuthorized(options)
    logTelemetry("tool_verify_test_data_usage_called")

    const testFolder = getTestFolder()
    if (!testFolder) {
      throw new Error(
        'No SAP testing folder configured. Ask the user to run "ABAP FS: Enable SAP UI Testing Features".'
      )
    }

    const bypassNotice = workflowBypassNotice(options.input, "SE16N workflow proof")
    const result = await verifyTestDataUsage(
      testFolder,
      options.input.program,
      options.input.tcId,
      {
        skipWorkflowValidation: !!bypassNotice
      }
    )
    return new vscode.LanguageModelToolResult([
      new vscode.LanguageModelTextPart(
        [...(bypassNotice ? [bypassNotice] : []), ...result.messages].join("\n")
      )
    ])
  }
}

export function registerVerifyTestDataUsageTool(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_verify_test_data_usage", new VerifyTestDataUsageTool())
  )
}
