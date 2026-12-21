/**
 * Language Model Tools Index
 * Central registration point for all ABAP FS LM tools
 */

import * as vscode from "vscode"
import { registerToolWithRegistry } from "./toolRegistry"
import { registerCustomizingTools } from "./customizingTools"
import { ActivateTool } from "./activateTool"
import { registerMermaidTools } from "./mermaidTools"
import { registerDumpAnalysisTool } from "./dumpAnalysisTool"
import { registerTraceAnalysisTool } from "./traceAnalysisTool"
import { registerWhereUsedTool } from "./whereUsedTool"
import { registerSearchObjectsTool } from "./searchObjectsTool"
import { registerGetObjectLinesTool } from "./getObjectLinesTool"
import { registerSearchObjectLinesTool } from "./searchObjectLinesTool"
import { registerGetObjectInfoTool } from "./getObjectInfoTool"
import { registerGetBatchLinesTool } from "./getBatchLinesTool"
import { registerGetObjectByUriTool } from "./getObjectByUriTool"
import { registerCreateObjectTool } from "./createObjectTool"
import { registerOpenObjectTool } from "./openObjectTool"
import { registerReplaceStringTool } from "./replaceStringTool"
import { registerEditReview } from "../editReview"
import { registerDownloadTool } from "./downloadTool"
import { registerExecuteCommandTool } from "./executeCommandTool"
import { registerGetWorkspaceUriTool } from "./getWorkspaceUriTool"
import { registerGetObjectUrlTool } from "./getObjectUrlTool"
import { registerDocumentationTool } from "./documentationTool"
import { registerAbapKeywordDocuTool } from "./abapKeywordDocuTool"
import { registerUnitTestTools } from "./unitTestTools"
import { registerClassRunTool } from "./classRunTool"
import { registerAtcTools } from "./atcTools"
import { registerTransportTool } from "./transportTool"
import { registerDataQueryTool } from "./dataQueryTool"
import { registerSqlSyntaxTool } from "./sqlSyntaxTool"
import { registerTestDocumentationTool } from "./testDocumentationTool"
import { ManageTextElementsTool } from "./textElementsTools"
import { registerSAPSystemInfoTool } from "./sapSystemInfoTool"
import { registerConnectedSystemsTool } from "./connectedSystemsTool"
import { registerWorkbookCellSettingsTool } from "./workbookCellSettingsTool"
import { registerConfiguredSystemsTool } from "./configuredSystemsTool"
import {
  ABAPDebugSessionTool,
  ABAPBreakpointTool,
  ABAPDebugStepTool,
  ABAPDebugVariableTool,
  ABAPDebugStackTool,
  ABAPDebugStatusTool
} from "./abapDebuggerTool"
import { registerVersionHistoryTool } from "./versionHistoryTool"
import { registerSubagentConfigTool } from "./subagentConfigTool"
import { registerGetTestFolderTool } from "./getTestFolderTool"
import { registerSapTestSetupTool } from "./sapTestSetupTool"
import { registerGetSapWebGuiUrlTool } from "./getSapWebGuiUrlTool"
import { registerBuildTestIndexTool } from "./buildTestIndexTool"
import { registerBuildTestIndexDocxTool } from "./buildTestIndexDocxTool"
import { registerSplitTestCasesTool } from "./splitTestCasesTool"
import { registerVerifyTestDataUsageTool } from "./verifyTestDataUsageTool"
import { registerCheckTestDataTool } from "./checkTestDataTool"
import { registerBuildEvidenceReportTool } from "./buildEvidenceReportTool"
import { registerPlaywrightTestTool } from "./playwrightTestTool"
import { registerAnalyzeAnstEnhancementsTool } from "./analyzeAnstEnhancementsTool"
import { WebviewManager } from "../webviewManager"
import { registerHeartbeatTool, initializeHeartbeatService } from "../heartbeat"
import { registerAdtDiscoveryTool } from "./adtDiscoveryTool"
import { registerRelationAnalysisTool } from "./relationAnalysisTool"
import { registerRepositoryWorkflowTools } from "./repositoryWorkflowTools"
import { registerObjectTransportStatusTool } from "./objectTransportStatusTool"
import { registerSetTransportForNextObjectSaveTool } from "./nextObjectSaveTransportTool"
import { registerApplyRepositoryWorkflowObjectTool } from "./repositoryWorkflowApplyTool"
import { registerRecordRepositoryWorkflowObjectActivationTool } from "./repositoryWorkflowActivationRecordTool"

/**
 * Register all language model tools
 */
export async function registerAllTools(context: vscode.ExtensionContext): Promise<void> {
  // Shared utilities (no registration needed - just exports)
  // Already available via: import { ... } from './lm-tools/shared'

  registerCustomizingTools(context)

  // 1. Mermaid Tools (4 tools)
  registerMermaidTools(context)

  // 2. Analysis Tools
  registerDumpAnalysisTool(context)
  registerTraceAnalysisTool(context)
  registerWhereUsedTool(context)

  // 3. Core Object Tools
  context.subscriptions.push(registerToolWithRegistry("abapfs_activate_object", new ActivateTool()))
  registerSearchObjectsTool(context)
  registerGetObjectLinesTool(context)
  registerSearchObjectLinesTool(context)
  registerGetObjectInfoTool(context)
  registerGetBatchLinesTool(context)
  registerGetObjectByUriTool(context)
  registerCreateObjectTool(context)
  registerOpenObjectTool(context)
  registerEditReview(context)
  registerReplaceStringTool(context)
  registerDownloadTool(context)
  registerExecuteCommandTool(context)
  registerGetWorkspaceUriTool(context)
  registerGetObjectUrlTool(context)

  // 4. Documentation Tools
  registerDocumentationTool(context)
  registerAbapKeywordDocuTool(context)

  // 5. Unit Test Tools
  registerUnitTestTools(context)
  registerClassRunTool(context)

  // 6. ATC Tools
  registerAtcTools(context)

  // 7. Transport Tool
  registerTransportTool(context)

  // 8. Data Query Tool
  registerDataQueryTool(context)

  // 9. SQL Syntax Tool
  registerSqlSyntaxTool(context)

  // 10. Test Documentation Tool
  registerTestDocumentationTool(context)

  // 11. Text Elements
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_manage_text_elements", new ManageTextElementsTool())
  )

  // 12. SAP System Info Tool
  registerSAPSystemInfoTool(context)

  // 13. Connected Systems Tool (for MCP clients to discover available connections)
  registerConnectedSystemsTool(context)
  registerConfiguredSystemsTool(context)

  // SAP Data Workbook cell settings (name, system marker, row limit)
  registerWorkbookCellSettingsTool(context)

  // 14. Debugger Tools (6 tools)
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_manage_debug_session", new ABAPDebugSessionTool())
  )
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_manage_breakpoints", new ABAPBreakpointTool())
  )
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_step_debugger", new ABAPDebugStepTool())
  )
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_inspect_variable", new ABAPDebugVariableTool())
  )
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_get_debug_stack", new ABAPDebugStackTool())
  )
  context.subscriptions.push(
    registerToolWithRegistry("abapfs_get_debug_status", new ABAPDebugStatusTool())
  )

  // 15. Version History Tool
  registerVersionHistoryTool(context)

  // 16. Subagent Configuration Tool
  registerSubagentConfigTool(context)

  // 17. Heartbeat Tool (OpenClaw-style periodic LLM monitoring)
  registerHeartbeatTool(context)

  // 18. ADT Discovery Tool
  registerAdtDiscoveryTool(context)

  // 19. Object Relations Tool
  registerRelationAnalysisTool(context)

  // 20. SAP UI Testing setup
  registerSapTestSetupTool(context)

  // 21. SAP UI Testing Tools (10 tools)
  registerGetTestFolderTool(context)
  registerGetSapWebGuiUrlTool(context)
  registerBuildTestIndexTool(context)
  registerBuildTestIndexDocxTool(context)
  registerSplitTestCasesTool(context)
  registerVerifyTestDataUsageTool(context)
  registerCheckTestDataTool(context)
  registerBuildEvidenceReportTool(context)
  registerPlaywrightTestTool(context)
  // 22. ANST Enhancement Analysis Tool
  registerAnalyzeAnstEnhancementsTool(context)
  registerRepositoryWorkflowTools(context)
  registerObjectTransportStatusTool(context)
  registerSetTransportForNextObjectSaveTool(context)
  registerApplyRepositoryWorkflowObjectTool(context)
  registerRecordRepositoryWorkflowObjectActivationTool(context)

  // Initialize heartbeat service (will auto-start if enabled in config)
  const heartbeatService = initializeHeartbeatService(context)
  const heartbeatConfig = vscode.workspace.getConfiguration("abapfs.heartbeat")
  if (heartbeatConfig.get("enabled", false)) {
    heartbeatService.start()
  }
  // Initialize WebviewManager singleton (required for data query tool)
  WebviewManager.getInstance(context)
}
