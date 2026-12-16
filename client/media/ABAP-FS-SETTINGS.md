# ABAP FS Settings Reference

This document provides a comprehensive reference for all ABAP FS extension settings and is meant for AI agents. AI agents can use this to help users understand, configure, and troubleshoot the extension.

---

## Table of Contents

1. [SAP System Connection Settings](#1-sap-system-connection-settings)
2. [Fun Notifications](#2-fun-notifications)
3. [MCP Server Settings](#3-mcp-server-settings)
4. [Embedded GUI Settings](#4-embedded-gui-settings)
5. [ABAP Cleaner Integration](#5-abap-cleaner-integration)
6. [Local File Storage](#6-local-file-storage)
7. [AI Subagents](#7-ai-subagents)
8. [Heartbeat Service](#8-heartbeat-service)
9. [Feed Subscriptions](#9-feed-subscriptions)
10. [Blame Annotations](#10-blame-annotations)
11. [Editor Defaults](#11-editor-defaults)
12. [Repository Comparison](#12-repository-comparison)
13. [SAP Data Workbook](#13-sap-data-workbook)
14. [Agent Chat (ACP)](#14-agent-chat-acp)
15. [Edit Review (Keep / Undo)](#15-edit-review-keep--undo)
16. [Experimental Activation Verification](#16-experimental-activation-verification)
17. [System One (Jev and Laya)](#17-system-one-jev-and-laya)
18. [Class Run Tool](#18-class-run-tool)

---

## 16. Experimental Activation Verification

### `abapfs.activation.experimentalVerification`

- **Type:** boolean
- **Default:** `false`
- **Scope:** application (User Settings only; Workspace and Folder overrides are not supported)
- **Status:** experimental and brittle

Opt in to saved-editor source comparison, post-activation active-state checks, and automatic
recovery of class methods SAP omitted from its inactive list during single-object activation.
Method comparison reuses the repository formatter's ABAPLint token-aware whitespace normalization.
Exact-save comparison stays stricter; both preserve literal contents and fall back to unmodified
text (apart from CRLF normalization) when tokenization is unsafe.
Unreadable source stops opted-in activation rather than bypassing verification.

Recovery temporarily saves a comment into affected methods, restores the pre-activation source,
and activates again. It verifies both saves and the final active source. Normal transport prompts
can appear; cancellation, interruption, or concurrent edits can leave partial changes or the
temporary comment in SAP. Review the inactive source before retrying. This is not an atomic
operation. Leave disabled unless you need the workaround and accept these limitations.

Does not affect Load unactivated objects or explicit batch activation, including their existing
inactive-list verification. Takes effect on the next single-object activation; no reload needed.

---

## 1. SAP System Connection Settings

### Managing Connections

**Recommended: Use the SAP Connection Manager GUI**

Run command: `ABAP FS: Connection Manager` (or press `Ctrl+Shift+P` and search for it)

The Connection Manager provides a visual interface to:
- **Add** new SAP system connections with a guided form
- **Edit** existing connections
- **Delete** connections (single or bulk)
- **Export** connections to JSON for sharing with team members
- **Import** connections from JSON files
- **Create BTP/Cloud connections** from service keys or endpoints
- **Bulk edit usernames** across multiple connections
- **Choose storage location**: User settings (global) or Workspace settings (project-specific)

**Note:** Passwords are NEVER stored in settings files. On first connection, the user will be prompted for their password, which is then securely stored in the operating system's credential manager.

---

### `abapfs.remote`

The main setting for configuring SAP system connections. This is an object where each key is a connection ID (e.g., `dev100`, `prod`) and the value contains connection details.

| Property | Type | Default | Min/Max | Description |
|----------|------|---------|---------|-------------|
| `url` | string | `"https://myserver:44300"` | - | The HTTP(S) URL of the SAP development server. Must include protocol and port. |
| `username` | string | `"developer"` | - | SAP user name for authentication. Password is requested at runtime and stored securely. |
| `client` | string | `"001"` | 3 chars | SAP client number (3 digits). |
| `language` | string | `"en"` | 2 chars | Login language code (ISO 639-1). |
| `atcapprover` | string | `""` | - | Default ATC (ABAP Test Cockpit) approver username for exemption requests. |
| `atcVariant` | string | `""` | - | Default ATC check variant to use for code quality checks. |
| `landscape` | string | `""` | - | Optional free text naming the landscape this system belongs to (e.g. `S4 Finance`), so systems of the same landscape can be related. |
| `clientType` | string | `""` | - | Optional free text describing the role of this system/client (e.g. `Configuration`, `Development`, `Unit Test`, `QA`, `Pre-Prod`, `Production`). |
| `allowSelfSigned` | boolean | `false` | - | Accept self-signed SSL certificates. **Reduces connection security.** Use only for development servers. |
| `customCA` | string | `"/secrets/myCA.pem"` | - | Path to custom Certificate Authority certificate file (PEM format) for corporate CAs. |
| `diff_formatter` | string | `"ADT formatter"` | enum: `ADT formatter`, `AbapLint`, `simple` | Code formatter to use when comparing versions. |
| `maxDebugThreads` | integer | `4` | 1-20 | Maximum concurrent debug threads per debugging session. |

#### OAuth Sub-properties (for BTP/Cloud systems)

| Property | Type | Required | Description |
|----------|------|----------|-------------|
| `oauth.clientId` | string | Yes | OAuth 2.0 client ID from BTP service key. |
| `oauth.clientSecret` | string | Yes | OAuth 2.0 client secret. |
| `oauth.loginUrl` | string | Yes | OAuth token endpoint URL. |
| `oauth.saveCredentials` | boolean | No | Whether to persist OAuth tokens. |

#### SAP GUI Sub-properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `sapGui.disabled` | boolean | `false` | Disable SAP GUI integration entirely. |
| `sapGui.guiType` | enum | `"SAPGUI"` | GUI type: `SAPGUI` (desktop), `WEBGUI_CONTROLLED` (browser without password exposure), `WEBGUI_UNSAFE` (external browser), `WEBGUI_UNSAFE_EMBEDDED` (embedded webview). |
| `sapGui.server` | string | - | Application server hostname (direct SAP GUI connection). |
| `sapGui.systemNumber` | string | - | System number (2 digits, for direct connection). |
| `sapGui.group` | string | - | Logon group name (load balancing). |
| `sapGui.messageServer` | string | - | Message server hostname (load balancing). |
| `sapGui.messageServerPort` | string | `"3600"` | Message server port. |
| `sapGui.routerString` | string | - | SAP Router string for connections through firewalls. |

**GUI Type Options:**
- `SAPGUI` - Use desktop SAP GUI (default, most secure)
- `WEBGUI_CONTROLLED` - Use WebGUI in default browser (secure, no password exposure)
- `WEBGUI_UNSAFE` - Use WebGUI in default browser (⚠️ may expose password in URL)
- `WEBGUI_UNSAFE_EMBEDDED` - Use WebGUI embedded in VS Code (⚠️ may expose password). If this shows a blank page, see `abapfs.sapGui.useIntegratedBrowser` below.

**Example Configuration:**
```json
{
  "abapfs.remote": {
    "dev100": {
      "url": "https://dev-server.company.com:44300",
      "username": "DEVELOPER",
      "client": "100",
      "language": "en",
      "allowSelfSigned": false
    }
  }
}
```

---

## 2. Fun Notifications

### `abapfs.nativeNotifications`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `nativeNotifications` | boolean | `false` | Also show ABAP FS information, warning and error messages as OS notifications while VS Code is minimized or not focused. Enable in User Settings; messages and action buttons remain available inside VS Code. |

Works in local desktop windows, not remote extension hosts. The extension includes the Windows and macOS notification helpers; Linux uses the desktop's `notify-send` utility. Status bar messages and progress updates are not mirrored.

### `abapfs.copilot.professionalNotifications`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `professionalNotifications` | boolean | `false` | When `true`, disables fun emoji prefixes on notifications and shows plain professional messages. When disabled (default), notifications include playful emojis like "🎉 Activated!", "✅ Tests passed!". |

**Example:**
```json
{
  "abapfs.copilot.professionalNotifications": true
}
```

---

## 3. MCP Server Settings

The MCP (Model Context Protocol) server allows external AI tools like Cursor, Claude Desktop, Eclipse ADT etc., to use ABAP FS tools.

### `abapfs.mcpServer.autoStart`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `autoStart` | boolean | `false` | Automatically start the MCP server when the extension activates. |

### `abapfs.mcpServer.port`

| Property | Type | Default | Min/Max | Description |
|----------|------|---------|---------|-------------|
| `port` | integer | `4847` | 1024-65535 | Port number for the MCP HTTP server. Change if default port conflicts with other services. |

### `abapfs.mcpServer.apiKey`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `apiKey` | string | `""` | API key for MCP server authentication. Clients must include this as `Authorization: Bearer <key>`. Empty = no authentication (not recommended for shared machines). |

### `abapfs.mcpServer.exposeEditTool`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `exposeEditTool` | boolean | `true` | Offer the `replace_string_in_abap_object` edit tool to MCP clients and Agent Chat agents. When `false`, they get all other ABAP FS tools (read-only access); Agent Chat agents can still edit with their own file tools. Copilot in VS Code always has the tool. Applies to new MCP sessions. |

**Example:**
```json
{
  "abapfs.mcpServer.autoStart": true,
  "abapfs.mcpServer.port": 4847,
  "abapfs.mcpServer.apiKey": "your-secret-api-key",
  "abapfs.mcpServer.exposeEditTool": true
}
```

---

## 4. Embedded GUI Settings

### `abapfs.autoOpenUnsupportedInGui`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `autoOpenUnsupportedInGui` | boolean | `true` | application | Automatically open unsupported object types (like SAPGUI-only objects) in SAP GUI. When `false`, shows a message with manual options instead. |

**Example:**
```json
{
  "abapfs.autoOpenUnsupportedInGui": true
}
```

### `abapfs.sapGui.useIntegratedBrowser`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `useIntegratedBrowser` | boolean | `true` | resource | Use VS Code's integrated browser (Simple Browser) instead of the embedded WebView for SAP GUI. Enable this if the embedded WebView shows a blank page due to SAP clickjacking frame protection. Enabled by default |

When enabled, all embedded SAP GUI actions (toolbar button, command palette, Run Transaction) will open in VS Code's Simple Browser instead of a webview iframe. This avoids clickjacking restrictions that some SAP systems enforce.

> **Related VS Code setting:** `simpleBrowser.useIntegratedBrowser` (experimental, desktop only) — controls whether VS Code's Simple Browser itself uses the integrated browser engine instead of a webview. Enabling both settings together may provide the best compatibility.

**Example:**
```json
{
  "abapfs.sapGui.useIntegratedBrowser": true
}
```

### `abapfs.sapGui.useSapshcut`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `useSapshcut` | boolean | `false` | application | On Windows, launch SAP GUI directly with `sapshcut.exe` instead of a temporary `.sap` shortcut. This may be faster on some systems, but is not guaranteed to work with every SAP GUI setup. If ABAP FS cannot start `sapshcut.exe`, it falls back to the standard `.sap` shortcut launch. |

**Example:**
```json
{
  "abapfs.sapGui.useSapshcut": true
}
```

---

## 5. ABAP Cleaner Integration

Integration with [SAP ABAP Cleaner](https://github.com/SAP/abap-cleaner) for automatic code formatting.

### `abapfs.cleaner`

| Sub-property | Type | Default | Min/Max | Description |
|--------------|------|---------|---------|-------------|
| `enabled` | boolean | `false` | - | Enable ABAP Cleaner integration. Must also set `executablePath`. |
| `executablePath` | string | `""` | - | Full path to `abap-cleanerc.exe` (command line version). **Required.** Example: `C:\tools\abap-cleaner\abap-cleanerc.exe` |
| `profilePath` | string | `""` | - | Path to custom cleanup profile (`.cfj` file). Leave empty for default rules. |
| `targetRelease` | enum | `"latest"` | `7.02`-`7.57`, `latest` | Target ABAP release version. Determines which language features the cleaner can use. Use lower version for backwards compatibility. |
| `showStatistics` | boolean | `true` | - | Show cleanup statistics (number of changes) after processing. |
| `showAppliedRules` | boolean | `false` | - | Show which specific cleanup rules were applied (verbose output). |
| `cleanOnSave` | boolean | `false` | - | Automatically clean ABAP code when saving files. |
| `lineRange.enabled` | boolean | `false` | - | Enable line range cleaning (clean only selected lines). |
| `lineRange.expandRange` | boolean | `true` | - | Automatically expand range to include complete statements. |
| `timeout` | number | `30000` | 5000-300000 | Timeout in milliseconds for cleanup operations (30000ms = 30 seconds). |

**Example:**
```json
{
  "abapfs.cleaner": {
    "enabled": true,
    "executablePath": "C:\\tools\\abap-cleaner\\abap-cleanerc.exe",
    "targetRelease": "7.57",
    "cleanOnSave": false,
    "showStatistics": true
  }
}
```

---

## 6. Local File Storage

### `abapfs.localfs.preferGlobal`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `preferGlobal` | boolean | `false` | resource | Store non-ABAP files (like AI agent configs, hidden files starting with `.`) in a global folder shared by all workspaces, instead of per-workspace storage. Useful for sharing AI agent configurations across projects. |

**Example:**
```json
{
  "abapfs.localfs.preferGlobal": true
}
```

---

## 7. AI Subagents

Subagents delegate specialized ABAP tasks to cheaper/faster AI models to reduce costs and preserve context window of main agent.

### `abapfs.subagents.enabled` (deprecated)

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `enabled` | boolean | `false` | application | Deprecated compatibility setting. Use `abapfs.subagents.enabledAgents` to control general agents individually. |

### `abapfs.subagents.models`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `models` | object | `{}` | application | User-level model assignments for all general and testing agents. Use the unified model panel or `abapfs_manage_subagents`. |

### `abapfs.subagents.enabledAgents`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `enabledAgents` | object | `{}` | application | User-level visibility for each general agent. Testing agents are controlled together by SAP testing-folder readiness. |

**Note:** A general agent cannot be enabled without an available model. When SAP Testing is ready, all nine testing agents must have models before the testing group is available. Use the built-in unified configuration tool. Changes take effect without a reload.

---

## 8. Heartbeat Service

Background monitoring service that periodically runs an LLM to check SAP systems and send reminders.

### `abapfs.heartbeat.enabled`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `enabled` | boolean | `false` | resource | Enable heartbeat service. **Requires `model` to be configured first.** |

### `abapfs.heartbeat.every`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `every` | string | `"30m"` | resource | Heartbeat check interval. Format: number + unit (`5m` = 5 minutes, `1h` = 1 hour, `30s` = 30 seconds). Minimum: 1m, recommended: 5-30m. |

### `abapfs.heartbeat.model`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `model` | string | `""` | resource | **Required.** Language model to use for heartbeat. Examples: `"GPT-4o mini"`, `"Claude Haiku 4"`. **Use cheap models to minimize costs!** |

### `abapfs.heartbeat.prompt`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `prompt` | string | `""` | resource | Custom heartbeat prompt. If empty, uses `heartbeat.json` watchlist in workspace to build the prompt automatically. |

### `abapfs.heartbeat.ackMaxChars`

| Property | Type | Default | Min/Max | Scope | Description |
|----------|------|---------|---------|-------|-------------|
| `ackMaxChars` | number | `300` | 0-1000 | resource | Maximum characters allowed after `HEARTBEAT_OK` response before treating it as an alert. Prevents false positives. |

### `abapfs.heartbeat.maxHistory`

| Property | Type | Default | Min/Max | Scope | Description |
|----------|------|---------|---------|-------|-------------|
| `maxHistory` | number | `100` | 10-1000 | resource | Maximum heartbeat history entries to keep. Older entries are pruned. |

### `abapfs.heartbeat.maxConsecutiveErrors`

| Property | Type | Default | Min/Max | Scope | Description |
|----------|------|---------|---------|-------|-------------|
| `maxConsecutiveErrors` | number | `20` | 1-50 | resource | Auto-pause heartbeat after this many consecutive errors. Prevents runaway costs from repeated failures. |

### `abapfs.heartbeat.activeHours`

Restrict heartbeat to active hours to save costs during off-hours.

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `activeHours` | object | `null` | Restrict heartbeat to specified hours. |
| `activeHours.start` | string | - | Start time in 24h format (e.g., `"08:00"`). |
| `activeHours.end` | string | - | End time in 24h format (e.g., `"22:00"` or `"24:00"`). |
| `activeHours.timezone` | string | - | Timezone: `"local"`, `"utc"`, or IANA timezone (e.g., `"America/New_York"`). |

### `abapfs.heartbeat.notifyOnAlert`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `notifyOnAlert` | boolean | `true` | resource | Show VS Code notification when heartbeat finds something that needs attention. |

### `abapfs.heartbeat.notifyOnError`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `notifyOnError` | boolean | `true` | resource | Show VS Code notification when heartbeat encounters an error. |

**Example:**
```json
{
  "abapfs.heartbeat.enabled": true,
  "abapfs.heartbeat.model": "GPT-4o mini",
  "abapfs.heartbeat.every": "15m",
  "abapfs.heartbeat.activeHours": {
    "start": "08:00",
    "end": "18:00",
    "timezone": "local"
  },
  "abapfs.heartbeat.maxConsecutiveErrors": 10
}
```

---

## 9. Feed Subscriptions

ADT feed subscriptions for monitoring SAP system events (transports, dumps, etc.).

**Configure via command:** `ABAP FS: Configure Feeds`

### `abapfs.feedSubscriptions`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `feedSubscriptions` | object | `{}` | Feed subscriptions organized by system ID → feed ID. Use the Configure Feeds command for easy setup. |

#### Per-Feed Properties

| Property | Type | Default | Min/Max | Description |
|----------|------|---------|---------|-------------|
| `enabled` | boolean | `false` | - | Whether this feed is actively polled. |
| `pollingInterval` | number | `300` | 120-86400 | Polling interval in seconds (min 2 minutes, max 24 hours). |
| `notifications` | boolean | `true` | - | Show notifications for new feed entries. |
| `notificationLevel` | enum | `"all"` | `all`, `error`, `warning`, `info` | Filter notifications by severity level. |
| `query` | string | `""` | - | Custom query filter for this feed. |
| `useDefaultQuery` | boolean | `true` | - | Use the feed's default query instead of custom query. |

**Example:**
```json
{
  "abapfs.feedSubscriptions": {
    "dev100": {
      "runtime_errors": {
        "enabled": true,
        "pollingInterval": 300,
        "notifications": true,
        "notificationLevel": "error",
        "useDefaultQuery": true
      }
    }
  }
}
```

---

## 10. Blame Annotations

GitLens-style file blame annotations can be shown in two layouts. The render mode setting is global-only, so changing it in user settings affects every workspace.

### `abapfs.blame.renderMode`

| Property | Type | Default | Scope | Description |
|----------|------|---------|-------|-------------|
| `renderMode` | enum | `"gitlens"` | application | Controls how file blame annotations are rendered. `classic` keeps the original inline-after-code layout. `gitlens` uses a fixed GitLens-style blame lane before the code. |

**Allowed Values:**
- `classic` - Existing ABAP FS blame layout with annotations aligned after the code
- `gitlens` - GitLens-style fixed blame lane before the code with grouped blocks and heatmap edge coloring

**Example:**
```json
{
  "abapfs.blame.renderMode": "gitlens"
}
```

---

## 11. Editor Defaults

ABAP FS sets recommended editor defaults for ABAP files:

| Setting | Default Value | Description |
|---------|---------------|-------------|
| `editor.formatOnSave` | `true` | Automatically format ABAP code when saving (for `[abap]` files). |
| `editor.hover.delay` | `700` | Delay before showing hover information (ms). |
| `editor.hover.above` | `false` | Show hover below the cursor. |

These are automatically applied but can be overridden in user settings.

---

## Quick Setup Guide

### Step 1: Add SAP Connection (Easiest Way)

1. Press `Ctrl+Shift+P`
2. Run `ABAP FS: Connection Manager`
3. Click "Add Connection"
4. Fill in server details
5. Click "Save"

### Step 2: Connect to SAP

1. Press `Ctrl+Shift+P`
2. Run `ABAP FS: Connect to an ABAP system`
3. Select the connection
4. Enter password when prompted (stored securely in OS credential manager)

### Minimal Manual Setup

```json
{
  "abapfs.remote": {
    "myserver": {
      "url": "https://your-sap-server:44300",
      "username": "YOUR_USERNAME",
      "client": "100",
      "language": "en"
    }
  }
}
```

### Enable Heartbeat Monitoring

```json
{
  "abapfs.heartbeat.enabled": true,
  "abapfs.heartbeat.model": "GPT-4o mini (copilot)",
  "abapfs.heartbeat.every": "15m"
}
```

### Enable ABAP Cleaner

```json
{
  "abapfs.cleaner": {
    "enabled": true,
    "executablePath": "C:\\tools\\abap-cleaner\\abap-cleanerc.exe",
    "targetRelease": "latest"
  }
}
```

---

## 12. Repository Comparison

### `abapfs.repositoryWorkflows.root`

| Type | Default | Scope | Description |
|------|---------|-------|-------------|
| string | `""` | Application | Folder containing persistent repository comparison workflows. Empty uses `~/.abapfs/repository-workflows`. Workflows are not automatically archived or deleted. |

The folder contains SAP repository metadata and downloaded source snapshots. Keep it outside source control and protect it as sensitive development data.

### `abapfs.repositoryWorkflows.defaultConcurrency`

| Type | Default | Min/Max | Scope | Description |
|------|---------|---------|-------|-------------|
| number | `5` | 1-10 | Application | Global default used to initialize both source and target download concurrency for new workflows. Each workflow can then save separate values. |

Local snapshot verification has a separate per-workflow control in the Repository Comparison webview and does not increase SAP requests.

**Example:**

```json
{
  "abapfs.repositoryWorkflows.root": "D:\\ABAP-FS\\repository-workflows",
  "abapfs.repositoryWorkflows.defaultConcurrency": 4
}
```

See [Repository Comparison](../../docs/repository-comparison/index.md) for the complete workflow.

---

## 13. SAP Data Workbook

### `abapfs.workbook.tableWrap`

- **Type:** boolean
- **Default:** `true`
- **What it does:** In SAP Data Workbook (`.sapwb`) result tables, long values wrap onto several lines instead of making the table wider than the screen. Turn it off to keep every row on one line (the table then scrolls sideways).
- **Per cell:** a JavaScript cell can override it with `display.table(rows, { wrap: false })`.

---

## 14. Agent Chat (ACP)

Experimental chat panel for external coding agents (Claude Code, Codex, Gemini CLI, GitHub Copilot CLI and other Agent Client Protocol agents). The agent runs as a local process; ABAP FS serves its file reads and writes from SAP and can hand it the ABAP FS tools.

### Shared VS Code preferences

Agent Chat reads these existing settings; it does not register or modify them:

| Setting | Agent Chat behavior |
|---------|---------------------|
| `chat.fontSize`, `chat.fontFamily` | Transcript font; code retains the editor font. |
| `chat.persistentProgress`, `chat.persistentProgressVerbosity` | When available and enabled: verbose expands reasoning/tool details; compact/conversation collapse completed groups. ACP retains its own layout. |
| `chat.agent.thinkingStyle` | Legacy fallback when persistent progress is off: collapsed, collapsed preview, or fixed-height streaming reasoning. |
| `chat.agent.thinking.collapsedTools` | Legacy fallback: `off` expands tool details; `withThinking`/`always` collapse completed groups. |
| `chat.tools.autoExpandFailures` | Expand failed tool details and keep their group visible. |
| `workbench.reduceMotion` | Reduce chat/mascot animation; `auto` follows the OS. |
| `chat.notifyWindowOnResponseReceived` | `windowNotFocused` (default) notifies when VS Code is unfocused **or Agent Chat is hidden**; `always` notifies on every successful response; `off` disables completion notifications. |

Settings changes apply live. Completion notifications use the normal VS Code information message, with OS mirroring only when `abapfs.nativeNotifications` is enabled and VS Code is unfocused. OS permissions apply; remote extension hosts cannot deliver native notifications. Visible chat does not need keyboard focus to suppress the default notification. Cancelled/failed turns and history replay do not notify. Enter-to-send and bottom-following retain their existing behavior without additional settings.

### `abapfs.acp.enabled`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `enabled` | boolean | `true` | Show the **ABAP FS - Agent Chat** panel (secondary side bar). Turning it off stops all running agents. |

### `abapfs.acp.agents`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `agents` | object | `{}` | Agents that can be connected, keyed by display name. Each entry has `command` (required), `args` (string array) and `env` (object). **Add Agent** in the panel offers built-in entries for common agents, run through `npx`; the first start downloads the agent from npm. |

### `abapfs.acp.provideMcpServer`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `provideMcpServer` | boolean | `false` | Give each agent session the ABAP FS tools. ABAP FS starts its MCP server when needed and passes it over HTTP when the agent supports it, otherwise through a bundled stdio bridge. Leave off if the ABAP FS MCP server is already configured in the agent itself, otherwise the agent sees every tool twice. |

### `abapfs.acp.autoApprovePermissions`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `autoApprovePermissions` | enum | `"ask"` | `ask` shows a picker for every permission request from the agent. `allowAll` approves all requests, including shell commands. |

### `abapfs.acp.defaultWorkingDirectory`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `defaultWorkingDirectory` | string | `""` | Local folder the agent process and its terminal commands start in. Empty uses the first local workspace folder, or a private ABAP FS folder when the workspace only contains SAP systems. |

### `abapfs.acp.logTraffic`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `logTraffic` | boolean | `false` | Log all ACP messages to the **ABAP FS Agents Traffic** output channel. Includes prompts and file contents. |

**Example:**
```json
{
  "abapfs.acp.enabled": true,
  "abapfs.acp.provideMcpServer": true,
  "abapfs.acp.agents": {
    "Claude Code": {
      "command": "npx",
      "args": ["-y", "@agentclientprotocol/claude-agent-acp@latest"],
      "env": {}
    }
  }
}
```

See [Agent Chat](../../docs/agent-chat/index.md) for setup and usage.

---

## 15. Edit Review (Keep / Undo)

### `abapfs.editReview.enabled`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `enabled` | boolean | `false` | Review ABAP edits made through `replace_string_in_abap_object` (by Copilot, Agent Chat agents or MCP clients) and by Agent Chat agents' own file edit tools. Edits are still saved to SAP immediately; the edited object opens with changes highlighted, **Keep** accepts them and **Undo** writes the source from before the edits back to SAP (inactive). Per file. Leave off when ABAP FS tools are used from clients outside VS Code. |

**Example:**
```json
{
  "abapfs.editReview.enabled": true
}
```

---

## 17. System One (Jev and Laya)

Optional decision models that can filter the results of object search, find usages, and source search. Both engines are configured with environment variables, not settings; see [Decision Models: Jev and Laya](../../docs/ai/decision-models.md) for setup and [Use Jev or Laya in Copilot tools](../../docs/ai/decision-models.md#use-jev-or-laya-in-copilot-tools) for how the features work.

### `abapfs.systemOne.features`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `search` | string | `"Off"` | Engine for object search. `Off` makes no model requests; `jev` or `laya` ranks `abapfs_search_objects` results when the tool call includes an `intent`. |
| `findUsages` | string | `"Off"` | Engine for find usages. `jev` or `laya` hides `abapfs_find_usages` references whose source snippet does not fit the `intent`. Only applies when the call also sets `includeSnippets`. |
| `searchSource` | string | `"Off"` | Engine for source search. `jev` or `laya` hides `abapfs_search_object_source` matches that do not fit the `intent`. |

Shown as a table with one row per feature in the Settings editor.

- **Scope:** application (User Settings only).
- Object search sends the intent plus candidate names, types and descriptions. Find usages and source search also send ABAP source: the snippet of each reference or the matched line with its context lines. Jev is a hosted service run by TypeSafe AI; Laya runs where you host it.
- Selecting an engine that is not configured, or one that fails, does not affect the tool: its normal results are returned unchanged. The whole ranking has 2 minutes.

**Example:**
```json
{
  "abapfs.systemOne.features": { "search": "jev", "findUsages": "Off", "searchSource": "Off" }
}
```

### `abapfs.systemOne.cutoffs`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `search` | number (0 to 1) | `0.5` | Minimum score a candidate needs to be kept by object search. |
| `findUsages` | number (0 to 1) | `0.5` | Minimum score a reference needs to be kept by find usages. |
| `searchSource` | number (0 to 1) | `0.5` | Minimum score a match needs to be kept by source search. |

Shown as a table with one row per feature in the Settings editor. Raise a value (e.g. `0.7`) for shorter lists; lower it to keep more. If nothing reaches the cutoff, the original results are returned. A value outside 0 to 1 is ignored and `0.5` is used.

- **Scope:** application (User Settings only).
- Only applies while the same feature in `abapfs.systemOne.features` is `jev` or `laya`.

---

## 18. Class Run Tool

Settings for the `abapfs_run_class` AI tool. All are User Settings only (application scope).

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `abapfs.classRun.enabled` | boolean | `false` | Make the tool available to AI assistants. Copilot picks up the change straight away. For MCP clients, restart VS Code after turning it on or off, then start a new session in the MCP client. |
| `abapfs.classRun.allowedClasses` | object | `{}` | Classes allowed per connection ID, by exact name (case-insensitive). No wildcards. Systems without an entry allow no classes. Applies immediately; no restart needed. |
| `abapfs.classRun.inlineWaitSeconds` | number | `10` | Seconds (10-3600) to wait for the class to finish before returning a run ID. Does not stop the class. Applies immediately; no restart needed. |

**Example:**
```json
{
  "abapfs.classRun.enabled": true,
  "abapfs.classRun.allowedClasses": {
    "dev100": ["ZCL_DEMO_REPORT", "ZCL_DATA_FIX"]
  },
  "abapfs.classRun.inlineWaitSeconds": 10
}
```

---

## Troubleshooting

| Issue | Setting to Check | Solution |
|-------|------------------|----------|
| Can't connect to SAP | `abapfs.remote.*.url`, `*.username` | Verify URL includes protocol/port, username is correct. Password is entered at runtime. |
| SSL certificate errors | `abapfs.remote.*.allowSelfSigned`, `*.customCA` | Set `allowSelfSigned: true` for dev, or provide `customCA` path for corporate CA. |
| Heartbeat won't start | `abapfs.heartbeat.model` | Must be set before enabling. Use a cheap model like "GPT-4o mini". |
| ABAP Cleaner not working | `abapfs.cleaner.enabled`, `*.executablePath` | Both must be set. Verify `abap-cleanerc.exe` exists at the path. |
| Subagents disabled automatically | `abapfs.subagents.models` | Configure an available model for each active agent through the unified panel or `abapfs_manage_subagents`. |
| MCP server connection refused | `abapfs.mcpServer.autoStart`, `*.port` | Ensure autoStart is true, verify port isn't in use by another application. |
| Agent Chat panel missing | `abapfs.acp.enabled` | On by default; check that a user or workspace setting hasn't turned it off. The panel is in the secondary side bar. |
| Agent has no ABAP FS tools | `abapfs.acp.provideMcpServer` | Enable it and start a new chat, or add the MCP server in the agent's own config. |
| MCP client or agent cannot edit with `replace_string_in_abap_object` | `abapfs.mcpServer.exposeEditTool` | Must be `true`; start a new MCP session after changing it. |
| No Keep / Undo after AI edits | `abapfs.editReview.enabled` | Enable it. Edits through `replace_string_in_abap_object` and Agent Chat agents' file tools are tracked; edits written by MCP clients' own tools outside ABAP FS are not. |
| MCP client doesn't list `abapfs_run_class` | `abapfs.classRun.enabled` | Enable it, restart VS Code, then start a new session in the MCP client. |
| Password not saved in settings | (by design) | Passwords are stored in OS credential manager, not in settings files. |
| Object search, find usages, or source search is not filtered by Jev or Laya | `abapfs.systemOne.features`, `abapfs.systemOne.cutoffs` | The feature's row must be `jev` or `laya`, the engine's environment variables must be set before VS Code starts, and the call must include an `intent` (find usages also needs `includeSnippets`). Exact name lookups in object search are never ranked. Set the ABAP FS output channel to Debug to see each engine call and its scores. |

---

## Useful Commands

| Command | Description |
|---------|-------------|
| `ABAP FS: Connection Manager` | Open the visual connection management UI |
| `ABAP FS: Connect to an ABAP system` | Connect to a configured SAP system |
| `ABAP FS: Disconnect` | Disconnect from all SAP systems |
| `ABAP FS: Configure Feeds` | Configure ADT feed subscriptions |
| `ABAP FS: Search` | Search for ABAP objects |
| `ABAP FS: Show Blame` | Toggle file blame annotations for the active ABAP editor |
| `ABAP FS: Run in GUI` | Open current object in SAP GUI |
| `ABAP FS: Run in Embedded GUI` | Open transaction in embedded WebGUI |

---

*This document is designed for use by AI assistants to help users configure ABAP FS.*
