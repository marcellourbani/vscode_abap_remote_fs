# ABAP FS — ABAP Development in VS Code

**ABAP FS** is a VS Code extension that connects directly to your SAP system — giving you (and your AI assistant) live access to read code, query tables, run tests, debug, and manage objects without leaving the editor.

Ask Copilot "How does BAPI_USER_GET_DETAIL work?" and it finds the function, reads the code, checks where it's used, and examines related objects — all autonomously using 40 specialized SAP tools.

If you're used to SE38, SE24, or ADT in Eclipse, ABAP FS brings that same direct-system connectivity into VS Code — plus AI assistance, modern tooling, and the full VS Code extension ecosystem.

> **GitHub Repository:** [github.com/marcellourbani/vscode_abap_remote_fs](https://github.com/marcellourbani/vscode_abap_remote_fs)

---

## What you can do

> **Note:** A connected SAP system is the main feature gate for ABAP FS. Until you connect at least one system, SAP-backed AI tools, ABAP skills, and chat agents/subagents are hidden. The documentation and SAP testing setup tools remain available so you can configure the extension. Add a connection using Connection Manager, then run `ABAP FS: Connect to an ABAP system` from the Command Palette.

This is a high-level summary. See the left navigation for full feature pages.

| Area | Capabilities |
|------|-------------|
| **AI-Powered Development** | 40 tools give Copilot deep SAP awareness — search objects, read code, run tests, explain dumps, all via natural language |
| **Edit & Activate** | Browse, open, edit, and activate ABAP objects on the live system |
| **Repository Comparison** | [Discover and compare scoped repositories](#repository-comparison) across two systems, export results, and prepare reviewed assisted-apply plans |
| **Repository Usage** | [Review evidence of object usage](#repository-usage-analysis) from workload, jobs, and dependencies; investigate Unclear objects and export results or issues |
| **Editor Experience** | Enhanced hover info, custom editors, object properties, and dedicated ABAP views/panels |
| **Debug** | Full ABAP debugger with breakpoints, variable inspection, stepping, and debug recording |
| **Test** | Run unit tests, create test classes, generate test documentation |
| **SAP UI Testing** | Let Copilot analyse a report, design a test plan, automate it against SAP WebGUI, and produce a Word evidence report — see [SAP Testing](#sap-testing) |
| **Code Quality** | ATC analysis, syntax validation, where-used, ABAP Cleaner formatting |
| **Transport** | View and manage transport requests directly |
| **Version Control** | abapGit integration, revision history, blame gutter |
| **Data & SQL** | Run SQL queries against SAP tables, build multi-step data workbooks |
| **SAP GUI** | Launch embedded, native, or browser-based SAP GUI from the editor |
| **Diagrams & Docs** | Generate Mermaid diagrams and ABAP documentation from within VS Code |
| **Developer Tools** | REPL, Dumps/traces analysis, regex search, dependency graph, feed reader, communication log, RAP generator |

---

## New to ABAP FS?

1. [Installation](#installation-steps) — install the extension and connect to your SAP system
2. [Walkthrough](#getting-started-walkthrough) — a guided tour of the main features
3. [Connection Manager](#sap-connection-manager) — manage multiple SAP connections

---

## Using a non-GitHub Copilot AI tool?

Works with **Cursor, Claude Code, Windsurf, Claude Desktop, IBM Bob, 
Google Antigravity, Cline, Codex, Kiro**, AND all other
MCP-compatible clients, which these days is all of them.
See [MCP Server](#mcp-server-for-external-ai-tools) for setup.

Prefer to chat with Claude Code, Codex, Gemini CLI or another ACP agent inside VS Code? See [Agent Chat (ACP)](#agent-chat-acp) (experimental).

---

> **Tip:** GitHub Copilot (and any AI connected via MCP) has access to this documentation. Just ask your AI assistant about any feature and it can guide you.

# Installation Steps

Before proceeding, ensure you meet the [Prerequisites](prerequisite.md).

> **Note:** A connected SAP system is the main feature gate. Until at least one system is connected, SAP-backed AI tools, ABAP skills, and chat agents/subagents are hidden. The documentation and SAP testing setup tools remain available. Complete the connection steps below to unlock the SAP features.

## 1. Install the extension

1. Press `Ctrl+Shift+X` or Click on the extension icon on the activity bar to open the **Extensions** panel (left sidebar)
2. Search for **murbani.vscode-abap-remote-fs** or **ABAP remote filesystem**
3. Click **Install**, then restart VS Code

![Installation instructions](installationImage.png)

## 2. Configure a SAP system connection

1. Press `Ctrl+Shift+P` to open the **Command Palette** (the search bar for VS Code commands)
2. Type and run: **ABAP FS: Connection Manager**
3. In the connection manager window, click **Add SAP System** and fill in:
   - **URL** – your SAP system URL
   - **Client**, **Username**, **Language**
   - SAP GUI settings (optional)
4. Choose where to save the connection:
   - **User settings** – available in all your VS Code workspaces
   - **Workspace settings** – stored in the current project folder only

**Tips:**

- Passwords are stored in the OS credential manager, not in settings files.
- If a connection using a self-signed certificate fails, see [Self-Signed Certificates in VS Code](connection-manager.md#self-signed-certificates-in-vs-code).
- If a colleague already has connections configured, ask them to export via **Import/Export** and send you the JSON. User IDs and passwords are excluded from exports. You can then import and update your credentials in bulk using **Bulk Operations**.
- For SAP BTP systems, use **Cloud Support** to create a connection from a BTP Service Key or Endpoint.

## 3. Connect to a SAP system

1. Press `Ctrl+Shift+P` and run: **ABAP FS: Connect to an SAP system**
2. Select the system you configured
3. Enter your password if prompted
4. Wait a moment for VS Code to establish the connection

Once the connection is active, ABAP FS enables the SAP-backed AI tools, ABAP skills, and configured chat agents. SAP Testing also requires a testing folder; see [SAP Testing](#sap-testing).

## Password Management

- **Change password:** `Ctrl+Shift+P` → **ABAP FS: Change Connection Password** — select a system and enter your new password.
- **Forget password:** `Ctrl+Shift+P` → **ABAP FS: Forget connection password** — removes the stored password so you're prompted again on next connect.

## 4. Verify the connection

- Look for the **ABAP FS** icon in the **Activity Bar** (the vertical icon strip on the far left)
- Expand the views: **Transports**, **Dumps**, **ATC Finds**, **Traces**, **abapGit**
- Test object search: `Ctrl+Shift+P` → **ABAP FS: Search for object**

## Updates

The extension updates automatically if installed from the VS Code Marketplace and auto-update is enabled. To check: open the Extensions panel (`Ctrl+Shift+X`), find the extension, and verify **Auto Update** is on.

# Getting Started Walkthrough

When you install ABAP FS, VS Code automatically opens an interactive walkthrough. It guides you through the extension's features in a structured, step-by-step format.

## Walkthrough Stages

The walkthrough covers four progressive stages:

1. **Getting Connected** — Activate the extension, connect to an SAP system, navigate objects, search, run transactions, and launch SAP GUI.

2. **Core Features** — ABAP Cleaner, ATC code analysis, blame annotations, debugging, dump analysis, performance traces, transport management, unit tests.

3. **AI & Copilot** — AI-powered search, data queries, diagrams, where-used analysis, version history comparisons, AI-assisted unit tests, and skills.

4. **Advanced** — Communication log, cross-system comparison, debug recording & replay, dependency graphs, feed inbox, heartbeat monitoring, MCP setup, subagents, text elements.

## Re-opening the Walkthrough

The walkthrough shows automatically only once. To open it again:

1. Press `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (Mac) to open the **Command Palette** — a search bar for all VS Code commands.
2. Type **ABAP FS:Show Walkthrough** and press `Enter`.
3. Search for **ABAP** and select the walkthrough you want.

Alternatively, open **Help → Welcome** from the menu bar, then select the ABAP FS walkthrough from the list.

# SAP Connection Manager

> **Important:** A connected SAP system is the main availability trigger in ABAP FS. Until at least one system is connected, SAP-backed AI tools, ABAP skills, and chat agents/subagents remain hidden. Use the Connection Manager to add your first system, then run **ABAP FS: Connect to an SAP system**.

The Connection Manager is a visual interface for adding, editing, and organizing your SAP system connections. Open it from the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) by typing **ABAP FS: Connection Manager**.

## Adding a Connection

1. Open the Command Palette (`Ctrl+Shift+P`) and run **ABAP FS: Connection Manager**.
2. Click **Add Connection**.
3. Fill in the required fields (see [Configuration Fields](#configuration-fields) below).
4. Choose where to save: **User Settings** (available in all workspaces) or **Workspace Settings** (this project only).
5. Click **Save**. You will be prompted for your password on the first connect — it is stored securely in the OS credential manager, never in settings files.

## Configuration Fields

| Section | Fields |
|---|---|
| **Basic** | ADT URL, username, SAP client, language |
| **SSL** | Allow self-signed certificates, custom CA certificate |
| **SAP GUI** | Server, system number, router string, message server, GUI type (Desktop / Embedded WebGUI / Browser) |
| **OAuth** | Client ID, secret, login URL |
| **Advanced** | ATC approver, ATC check variant, max debug threads, diff formatter |
| **Classification** | Landscape, client type (both optional free text) |

Kerberos/SPNEGO uses upstream native prebuilds bundled in the extension. Supported targets are
Windows x64, macOS x64 and arm64, and Linux glibc 2.28 or later on x64, arm64, and s390x.
Kerberos/SPNEGO is not supported in native Windows ARM64 VS Code, on Linux musl/Alpine, or on
other targets without a prebuild. This does not block extension activation or other login methods.
On Windows on Arm, x64 VS Code under emulation uses the Windows x64 prebuild. Linux and macOS
prebuilds require compatible system GSSAPI libraries and valid OS Kerberos credentials.

## Classifying Systems (Landscape and Client Type)

Two optional free-text fields describe what a system is for:

- **Landscape** — the landscape the system belongs to, e.g. `S4 Finance`. Systems that share a landscape value belong together.
- **Client Type** — the role of the system or client, e.g. `Configuration`, `Development`, `Unit Test`, `QA`, `Pre-Prod`, `Production`.

The values are stored with the connection in `abapfs.remote`, and are also available as columns in the connection list:

```json
"abapfs.remote": {
  "dev100": { "landscape": "S4 Finance", "clientType": "Development" },
  "ut200": { "landscape": "S4 Finance", "clientType": "Unit Test" }
}
```

The *Get Configured SAP Systems* tool reports these values for a connection, so AI assistants can read them. The tool does not explain what they mean, and ABAP FS does not act on them itself. If you want an assistant to use them (for example, to create unit tests only in the `Unit Test` client), say so in your own skill or instructions file.

## Self-Signed Certificates in VS Code

If a connection fails after enabling **Allow self-signed certificates**, try setting VS Code's `http.proxySupport` setting to `fallback`:

```json
"http.proxySupport": "fallback"
```

Open **Preferences: Open User Settings (JSON)** from the Command Palette to add the setting. In some recent VS Code versions, the built-in HTTPS handling can ignore the certificate option used by ABAP FS. This workaround was reported to resolve that behavior. It may affect proxy handling, so restore the previous value if you rely on VS Code's proxy configuration and it causes problems.

## Import / Export

- **Export** — saves all connections to a JSON file (passwords excluded) for backup or sharing with colleagues.
- **Import** — merges connections from a previously exported JSON file.
- **BTP Service Key** — create a connection from a BTP Service Key JSON file.
- **BTP Endpoint** — create a connection via an interactive Cloud Foundry login flow.

## Bulk Operations

Select multiple connections using the checkboxes to:

- **Bulk delete** — remove several connections at once.
- **Bulk username edit** — update the username across multiple connections simultaneously.

A confirmation dialog appears before any bulk action is applied.

## Password Management

Passwords are stored securely in the OS credential manager (never in settings files).

| Command | What it does |
|---|---|
| **ABAP FS: Change Connection Password** | Select a system and enter a new password |
| **ABAP FS: Forget connection password** | Removes the stored password; you'll be prompted on next connect |

## User vs. Workspace Settings

Connections saved to **User Settings** are global — they appear in every VS Code workspace on your machine. Connections saved to **Workspace Settings** are stored in the `.vscode/settings.json` of the current project folder, making them easy to commit or share per project.

# MCP Server for External AI Tools

> **Prerequisites:** Complete the [Installation Steps](#installation-steps) first. You need VS Code with ABAP FS installed and configured with at least one SAP system connection.

> **Note:** ABAP FS has 40+ AI tools. When using GitHub Copilot in VS Code, all tools are available natively once a SAP system is connected — no MCP server needed. The MCP server is only for external AI clients.

## What Is This and Why Would You Need It?

**MCP (Model Context Protocol)** is an open standard that lets AI tools call external services. ABAP FS exposes its 39 SAP tools (search, read code, run tests, query data, etc.) via a local MCP server so that AI assistants outside of VS Code can use them.

> **Note:** MCP now supports both reading and writing ABAP code. See [Write Support](#write-support) for details.

**Use this if** you work with AI tools like Cursor, Claude Desktop, Claude Code, or Windsurf and want them to have the same SAP access that GitHub Copilot has inside VS Code.
Also applies to AI agents plugins for vscode like Cline/Continue/Roo code/... unless they support the [virtual filesystem API](https://code.visualstudio.com/api/extension-guides/virtual-workspaces) AFAIK only copilot does at the moment

**Don't need this if** you only use GitHub Copilot in VS Code — tools are already available there natively.

```text
┌─────────────────┐     MCP Protocol      ┌──────────────────┐     VS Code API     ┌─────────────┐
│  Cursor/Claude  │ ◄───────────────────► │  MCP Server      │ ◄─────────────────► │  ABAP FS    │
│  Desktop/etc.   │    localhost:4847     │  (in VS Code)    │                     │  Tools      │
└─────────────────┘                       └──────────────────┘                     └─────────────┘
```

**VS Code must remain open.** The MCP server runs inside VS Code — closing VS Code stops the server.

## Setup

### 1. Start the MCP Server

Press `Ctrl+Shift+P` and run: **ABAP FS: Start MCP Server**

That's it — the server starts immediately on the default port (4847). A notification confirms it's running.

> If you have GitHub Copilot installed, ABAP FS will ask whether you actually need the MCP server (Copilot already has native access to all tools). You can choose to start anyway or cancel.

### 2. (Optional) Change Port or Add API Key

Running the command automatically enables `autoStart` — VS Code will start the MCP server on every launch going forward. You don't need to touch settings for that.

If you need to change the port or secure the server with an API key:

Open VS Code Settings (`Ctrl+,`) and search for `abapfs.mcpServer`:

| Setting                      | Description                                                                 |
| ---------------------------- | --------------------------------------------------------------------------- |
| `abapfs.mcpServer.port`      | Default `4847` — change if there's a port conflict                          |
| `abapfs.mcpServer.apiKey`    | Optional. Recommended on shared machines to prevent unauthorized SAP access |
| `abapfs.mcpServer.exposeEditTool` | Default `true`. Turn off to give MCP clients read-only tools, without `replace_string_in_abap_object` |

Or add directly to your `settings.json`:

```json
{
  "abapfs.mcpServer.port": 4847,
  "abapfs.mcpServer.apiKey": "your-secret-key"
}
```

### 2. Connect to Your SAP System

Use the command `ABAP FS: Connect to an SAP system` (`Ctrl+Shift+P` to open the Command Palette). The MCP server needs an active SAP connection to serve tool requests.

### 3. Configure Your AI Tool

Add the following to your AI tool's MCP configuration. The URL is the same for all clients:

**Cursor** — `~/.cursor/mcp.json` or project `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "abap-fs": {
      "url": "http://localhost:4847/mcp"
    }
  }
}
```

**Claude Desktop** — see Claude's documentation for the config file location, then add the same block.

**Other MCP clients** — use the Streamable HTTP endpoint: `http://localhost:4847/mcp`

#### With API Key Authentication

If you set `abapfs.mcpServer.apiKey`, clients must send it as a Bearer token:

```json
{
  "mcpServers": {
    "abap-fs": {
      "url": "http://localhost:4847/mcp",
      "headers": {
        "Authorization": "Bearer your-secret-key"
      }
    }
  }
}
```

Without a matching key, requests return `401 Unauthorized`. The `/health` endpoint is always accessible without authentication.

### 4. Verify

In your AI tool, ask something SAP-related, for example:

- _"Search for classes containing 'USER'"_
- _"Show me the code for CL_ABAP_TYPEDESCR"_
- _"Run unit tests for ZCL_MY_CLASS"_

## Available Tools

All 40 ABAP FS tools are exposed, including:

| Tool                        | What It Does                       |
| --------------------------- | ---------------------------------- |
| `abapfs_search_objects`       | Search for objects by name pattern |
| `abapfs_get_object_source`     | Read source code                   |
| `abapfs_find_usages`           | Where-used analysis                |
| `abapfs_run_unit_tests`            | Execute ABAP unit tests            |
| `abapfs_run_atc_analysis`          | Run ATC code checks                |
| `abapfs_run_sql_query`        | Run SQL queries against SAP tables |
| `abapfs_workbook_cell_settings` | Read or set SAP Data Workbook cell names, systems and row limits |
| `abapfs_manage_transports` | Read transport data                |
| `abapfs_activate_object`             | List and batch-activate inactive ABAP objects |
| `replace_string_in_abap_object` | Edit ABAP source code (find & replace) |
| `get_abap_diagnostics`      | Get syntax errors/warnings for a file  |

## Skills

The server also offers the ABAP FS [AI skills](#ai-skills) through the MCP Skills extension, so AI tools that support it can load the same ABAP know-how Copilot uses. Skills are served next to the tools, and clients without skills support simply ignore them.

Shared: Clean ABAP, ABAP Code Review Helper, Code Writing Process, Performance (ECC and HANA), SAP Research, System Personality Report, SAP Customizing, SAP Data Workbook, ADT API Discovery and SAP Background Jobs. A skill comes with every file in its folder, so any reference documents or scripts next to its `SKILL.md` are available too.

Skills you switch off with **ABAP FS: Configure ABAP FS Skills** are hidden from MCP clients as well. The change applies immediately, and connected clients are told the list changed.

## Protocol versions

The server supports clients that start with `initialize` (protocol 2024-11-05 to 2025-11-25) and newer clients that start with `server/discover` (protocol 2026-07-28), on the same URL. Both work over HTTP and over the [stdio bridge](agent-chat/mcp.md#over-stdio-bridge).

## Write Support

MCP clients can now edit ABAP source code directly. The workflow:

1. **Get the file URI** — call `abapfs_get_workspace_uri` with object name/type/connection
2. **Read current code** — call `abapfs_get_object_source` or `abapfs_search_object_source`
3. **Check transport** — call `abapfs_get_object_transport_status` for the exact object. Never
   invent a request or description; use only a user-supplied or explicitly approved existing/new
   choice.
4. **Edit** — call `replace_string_in_abap_object` with the URI, old text, new text, and optional
   approved `transportChoice`. The tool saves through the normal provider and verifies the
   resulting inactive SAP source.
5. **Verify** — read `version: "inactive"` when inspecting pending source, then call
   `get_abap_diagnostics` with the same URI to check for syntax errors.

Edits are immediately synced to SAP (ABAP FS handles locking, saving, and unlocking automatically). The same tool is available to Copilot in VS Code. Enable `abapfs.editReview.enabled` to get a per-file Keep/Undo review in VS Code: the edited object opens with its changes highlighted, **Keep** acknowledges them and **Undo** writes the source from before the edits back to SAP. Leave it off when you drive ABAP FS from a client outside VS Code and don't watch the editor.


## Limitations

- **VS Code must stay open** — the server runs inside VS Code
- **Active SAP connection required** — tools need a connected system
- **Webview outputs appear in VS Code** — results from tools like data queries or Mermaid diagrams open as VS Code panels, not in the external tool
- **No navigation features** — Go to Definition, Find References, and hover documentation require the VS Code ABAP FS integration
- **Debugging requires VS Code** — the ABAP debugger is VS Code-specific

## Troubleshooting

### Server not starting

- Run `ABAP FS: Start MCP Server` from the Command Palette to start it manually
- If you previously chose "Disable MCP", re-run the command — it will start and re-enable auto-start
- Open the VS Code Output panel (`Ctrl+Shift+U`) and select "ABAP FS" for error messages
- Try a different port if 4847 is already in use (`abapfs.mcpServer.port` in settings)

### Tools not working

- Confirm VS Code is connected to an SAP system
- Check that the startup notification appeared when VS Code launched
- Verify the URL in your AI tool's config matches the configured port

### 401 Unauthorized

- Check that `Authorization: Bearer <key>` is configured in your MCP client
- Confirm the key in the client exactly matches `abapfs.mcpServer.apiKey` in VS Code settings

# Agent Chat (ACP)

> ⚠️ **EXPERIMENTAL FEATURE** - On by default; turn it off with `abapfs.acp.enabled`. Please report any issues.

**Agent Chat** lets you use external coding agents such as Claude Code, Codex, Gemini CLI or GitHub Copilot's CLI agent from a chat panel inside VS Code, working on your SAP systems through ABAP FS.

It uses the [Agent Client Protocol (ACP)](https://agentclientprotocol.com), an open standard for connecting editors to coding agents. ABAP FS is the ACP _client_: it starts the agent as a local process, shows its conversation, answers its file and terminal requests, and hands it the ABAP FS tools.

**Use this if** you prefer another agent over GitHub Copilot, but want to work inside VS Code with live SAP access, instead of switching to a separate terminal or app.

**Don't need this if** you only use GitHub Copilot Chat. All ABAP FS tools are already available there natively.

## Pages in this guide

| Page | What it covers |
| ---- | -------------- |
| [Setup](#agent-chat-setup) | Enable the feature, add an agent, connect |
| [Using Agent Chat](#using-agent-chat) | The panel, context, history, modes, permissions, edit review |
| [Settings Reference](#agent-chat-settings-reference) | Every `abapfs.acp.*` setting and related settings |
| [ABAP FS Tools for Agents (MCP)](#abap-fs-tools-for-agents-mcp) | How agents get the ABAP FS tools, HTTP vs stdio, manual setup |
| [Troubleshooting](#agent-chat-troubleshooting) | What to check when something doesn't work |

## How it works

```text
┌──────────────── VS Code ────────────────┐
│                                         │        stdin/stdout (ACP)       ┌──────────────┐
│  Agent Chat panel ◄──► ABAP FS ACP client ◄──────────────────────────────► │ Agent process│
│                          │      │       │                                 │ (Claude Code,│
│                          │      │       │      MCP (HTTP or stdio bridge) │  Codex, ...) │
│                          │   ABAP FS MCP server ◄─────────────────────────┤              │
│                          │      │       │                                 └──────┬───────┘
│                    ABAP FS file system  │                                        │
│                    + 40 SAP tools       │                                        ▼
│                          │              │                                  Agent's own AI
└──────────────────────────┼──────────────┘                                  provider
                           ▼
                       SAP system
```

1. **The agent runs locally.** When you connect, ABAP FS starts the agent's command (for example `npx -y @agentclientprotocol/claude-agent-acp@latest`) as a child process and talks ACP to it over stdin/stdout. Closing the panel's connection or VS Code stops the process.
2. **Your prompt goes to the agent.** The agent sends it to its own AI provider with its own login or API key. ABAP FS does not see or choose the model; it only shows what the agent reports.
3. **The agent reads files through ABAP FS.** ABAP FS announces that it can read and write files and run terminals. When the agent reads a file, the request comes back to VS Code, so it gets the live SAP source, including unsaved changes in open editors.
4. **The agent uses the ABAP FS tools.** With [`abapfs.acp.provideMcpServer`](#abap-fs-tools-for-agents-mcp) on, ABAP FS gives the agent its MCP server for each session, with the same tools Copilot has: search objects, read source, edit, activate, run unit tests, query tables, and more.
5. **Edits go to SAP.** ABAP source edits are saved to SAP immediately as inactive versions, with locking and transport handling done by ABAP FS. Turn on [edit review](using.md#reviewing-edits-keep--undo) to see and undo them.

## How SAP objects appear to the agent

Agents only understand local file paths. ABAP FS maps every `adt://<system>/<path>` resource to a path under a private folder of the extension (`.../acp-workspace/adt/<system>/<path>`). Requests for those paths are routed to the ABAP FS file system; **nothing is stored on your disk**.

With its first prompt, the agent gets a short note explaining this, listing the connected systems and their folders, and telling it to use the ABAP FS tools to find and edit objects.

Because the folders are virtual:

- The agent's shell commands, `grep`, `glob` and "does this file exist" checks do not see SAP objects.
- Agents' built-in edit tools often check the local disk before editing, and then fail with "file does not exist". The `replace_string_in_abap_object` tool works for every agent, so ABAP edits should go through it. See [ABAP FS Tools for Agents](#abap-fs-tools-for-agents-mcp).
- Local files in your workspace work normally.

## Limitations

- **VS Code must stay open.** The agent, the MCP server and the SAP connection all live in VS Code.
- **One active conversation at a time** in the panel. You can switch between past conversations from history.
- **Agent features vary.** History, modes, model selection, slash commands and images only appear when the agent supports them.
- **Edits are not in Copilot's "changed files" list.** Use [edit review](using.md#reviewing-edits-keep--undo) instead.

# Agent Chat Setup

> **Prerequisites:** Complete the [Installation Steps](#installation-steps) first and connect to at least one SAP system (`ABAP FS: Connect to an ABAP system`).

## 1. Open Agent Chat

Agent Chat is on by default (`abapfs.acp.enabled`). The **ABAP FS - Agent Chat** view appears in the secondary side bar (the right-hand side, next to Copilot Chat) and opens automatically.

To turn it off, open Settings (`Ctrl+,`), search for `abapfs.acp.enabled` and untick it, or add to `settings.json`:

```json
{
  "abapfs.acp.enabled": false
}
```

Turning it off stops all agents and hides the panel. Tick it again to bring the panel back.

## 2. Turn on the ABAP FS tools for agents (recommended)

```json
{
  "abapfs.acp.provideMcpServer": true
}
```

With this on, every agent session gets the ABAP FS tools, and ABAP FS starts its MCP server when needed. Without it, the agent can only read files and can't search, edit, activate or test ABAP objects, unless you add the MCP server in the agent's own configuration.

> If GitHub Copilot is installed, the first start of the MCP server asks whether you still need it. Choose to start it: Agent Chat needs it.

Details and alternatives: [ABAP FS Tools for Agents (MCP)](#abap-fs-tools-for-agents-mcp).

## 3. Add an agent

Click **Connect** in the panel, or run **ABAP FS Agents: Add Agent** from the panel's `...` menu or the Command Palette. A list of built-in agents opens:

| Agent | Command that is run |
| ----- | ------------------- |
| Claude Code | `npx -y @agentclientprotocol/claude-agent-acp@latest` |
| GitHub Copilot | `npx -y @github/copilot-language-server@latest --acp` |
| Codex CLI | `npx -y @zed-industries/codex-acp@latest` |
| Gemini CLI | `npx -y @google/gemini-cli@latest --experimental-acp` |
| Qwen Code | `npx -y @qwen-code/qwen-code@latest --acp --experimental-skills` |
| Auggie CLI | `npx -y @augmentcode/auggie@latest --acp` |
| Qoder CLI | `npx -y @qoder-ai/qodercli@latest --acp` |
| OpenCode | `npx -y opencode-ai@latest acp` |

Pick one and it is saved to your user settings. Agents you already added are not listed again.

**Built-in agents need:**

- **Node.js with `npx` on your `PATH`.** The first connect downloads the agent from npm, so it takes a while. Later connects use npm's cache, but `@latest` checks for a newer version each time.
- **Access to the npm registry.** Behind a corporate proxy, npm must be configured for it (`npm config get registry`, `npm config get proxy`).
- **The agent's own login.** For example, Claude Code needs a Claude login or `ANTHROPIC_API_KEY`, and Codex needs an OpenAI login or API key. Follow the agent's own documentation. ABAP FS does not handle these credentials.

### Custom agents

Choose **Custom agent...** in the list to enter:

1. A display name, for example `My Agent`.
2. The command line that starts it in ACP mode, for example `my-agent --acp`. Quotes are honoured for arguments with spaces.
3. Optional environment variables as `NAME=value`, separated by `;`.

Any agent that speaks ACP over stdio works. The [ACP website](https://agentclientprotocol.com) lists known agents and adapters.

### Editing agents in settings.json

Agents are stored in `abapfs.acp.agents`, keyed by display name:

```json
{
  "abapfs.acp.agents": {
    "Claude Code": {
      "command": "npx",
      "args": ["-y", "@agentclientprotocol/claude-agent-acp@latest"],
      "env": {}
    },
    "My Agent": {
      "command": "my-agent",
      "args": ["--acp"],
      "env": { "MY_AGENT_LOG_LEVEL": "debug" }
    }
  }
}
```

When the value is empty, autocomplete in `settings.json` offers each built-in agent as a snippet. **ABAP FS Agents: Manage Agents (Settings)** opens the setting, and **Remove Agent** deletes one.

> To pin a version instead of `@latest`, edit the entry, for example `@agentclientprotocol/claude-agent-acp@1.2.3`. If the agent is installed globally, you can use its command directly instead of `npx`.

## 4. Connect

Click **Connect** (plug icon) in the panel. With a single agent configured, it connects straight away; with several, you pick one. A notification shows progress while the agent starts.

Once connected, the panel shows the agent's name, and its modes and models if it has any. Type a prompt and press `Enter`.

## 5. Check that the tools arrived

Ask the agent:

> _List the ABAP FS tools you have._

or something SAP-specific:

> _Search for classes starting with ZCL_DEMO._

If the agent says it has no `abapfs_*` tools, see [Agent doesn't see ABAP FS tools](troubleshooting.md#agent-doesnt-see-abap-fs-tools).

## Optional: review edits

To see and undo the agent's ABAP edits in VS Code:

```json
{
  "abapfs.editReview.enabled": true
}
```

See [Reviewing edits](using.md#reviewing-edits-keep--undo).

# Using Agent Chat

## The panel

| Element | What it does |
| ------- | ------------ |
| **Prompt box** | Type your request; `Enter` sends it. Typing `/` shows the slash commands the agent offers, if any. |
| **Add Context...** (paperclip) | Attach files to the next prompt |
| **Mode picker** | Switch the agent's mode (for example plan / code), when the agent has modes |
| **Model picker** | Switch the agent's model, when the agent lets the client choose |
| **Send / Stop** | Send the prompt, or stop the running turn |
| **Title bar: New Chat** (`+`) | Start a fresh conversation with the same agent |
| **Title bar: Show Chats...** (history) | Reopen a previous conversation (only while connected) |
| **Title bar: Attach File / Cancel Turn / Disconnect** | Same as the commands of the same name |
| **Title bar `...` menu** | Connect, Add / Remove / Manage Agents, Restart, Show Log, Show Protocol Traffic |

All commands are also in the Command Palette under **ABAP FS Agents**.

The agent's replies stream in as they arrive. Tool calls, plans and sub-agent activity are shown inline. Some agents also show extra session options, such as on/off switches.

## Giving the agent context

- **Current file:** the file in the active editor shows as a faded chip above the prompt. Click it to attach it.
- **Selection:** when you select lines in an editor, the selection is attached to your next prompt automatically, like in Copilot Chat. The chip shows the file and line range, for example `ZCL_DEMO.clas.abap:12-30`. Click `x` to drop it. After you send, it is detached, so the next prompt doesn't carry it again unless you select something new.
- **Files:** use **Add Context...** or **Attach File** to add up to 10 files. Small files are sent inline when the agent supports it, otherwise as a reference to read.
- **Sent attachments:** attachments leave the composer when you send and appear as chips above your sent prompt. Both before sending (in the composer) and in sent prompts, hover over or keyboard-focus an image or supported text-file chip to preview it; click its name to open it in an editor tab. The composer's separate remove button only removes the attachment. Attached raster images up to 5 MB load a preview asynchronously; unreadable or larger files remain openable without a preview. Text/code/Markdown previews show plain text (up to 80 lines / 4,000 characters, for files up to 256 KB), preferring unsaved editor content when available. File chips reopen the **original file**, including virtual ABAP sources, even after its editor is closed—not a temporary copy. Hover previews are snapshots, whereas clicking opens the current file contents. Supported pasted images open from an extension-created temporary copy, cleaned up when the chat provider is disposed. Pasted non-image chips currently show the name only. If sending fails, attachments are restored for retry without replacing newly queued attachments (up to the ten-file limit).

Attachment chips and previews are saved locally with the prompt's display text so they can be restored when you reopen a conversation.

Attached SAP objects are passed as paths the agent can read through ABAP FS. You can also just name the object, for example "explain ZCL_DEMO's method GET_DATA", and the agent will find it with the ABAP FS tools.

## Conversation history

**Show Chats...** lists the agent's previous conversations, newest first, with a readable label (your first prompt) instead of an ID. Choose one to reopen it:

- If the agent can **load** sessions, the conversation is replayed into the panel.
- If it can only **resume**, the agent continues with its context, but earlier messages may not be shown again.
- If it supports neither, the history button shows nothing to reopen.

History is only offered while an agent is connected, and only for that agent. Conversations without any prompt are hidden.

**New Chat** starts a new conversation with the connected agent. The old one stays in history.

When replaying a conversation, Agent Chat uses locally saved prompt text and attachment chips, including image and text-file previews. Expanded file contents sent internally to the agent stay out of the displayed prompt. If no local display snapshot is available, the prompt is displayed as supplied by the agent.

Prompt display snapshots are stored in the extension's workspace storage (or extension storage when no workspace is open). They are not synced through VS Code settings.

The `[ABAP FS context]` workspace guidance is added to the first prompt of a new conversation only. Reopening history through **load** or **resume**, including after reloading VS Code and reconnecting, does not add that guidance again.

### Shared VS Code chat preferences

Agent Chat reuses VS Code settings rather than adding separate appearance settings:

- `chat.fontSize` and `chat.fontFamily` control transcript text; code keeps the editor font.
- Where available, `chat.persistentProgress` and `chat.persistentProgressVerbosity` control the corresponding reasoning/tool expansion behavior: **verbose** keeps details expanded; **compact** and **conversation** collapse completed groups. ACP keeps its own layout; it does not reproduce the native progress renderer.
- With persistent progress off (or on older VS Code versions), `chat.agent.thinkingStyle` controls collapsed, preview, or fixed-height streaming reasoning, and `chat.agent.thinking.collapsedTools` controls tool-group collapsing. ACP uses collapsed groups for both `withThinking` and `always`.
- `chat.tools.autoExpandFailures` keeps failed tool details and their group expanded.
- `workbench.reduceMotion` controls chat and mascot motion (`auto` follows the OS).

Changes apply without reloading. Enter sends; Shift+Enter inserts a newline. Scrolling follows new content only while you are at the bottom. There are no separate ACP settings for these behaviors.

`chat.notifyWindowOnResponseReceived` also applies to successful ACP response completion:

- `windowNotFocused` (default): notify when **VS Code is unfocused or Agent Chat is hidden**. Editing a file while chat remains visible does not notify.
- `always`: notify for every completed response.
- `off`: do not notify.

Completion notifications use the normal ABAP FS message path: a VS Code information notification, also mirrored to an OS notification when `abapfs.nativeNotifications` is enabled and VS Code is unfocused. Native mirroring is unavailable on remote extension hosts and subject to OS permissions. Cancelled/failed turns and history replay do not trigger notifications. Notifications contain a generic completion message, not response content.

## Permissions

Agents ask before running tools that change things, for example a shell command. A picker appears with the agent's options, such as _Allow once_, _Always allow_ and _Reject_. Pressing `Esc` cancels the request.

To approve everything without asking, set `abapfs.acp.autoApprovePermissions` to `allowAll`. Only do this when you trust the agent with your SAP access and your machine.

## Terminal commands

ABAP FS lets agents run shell commands. They run in the agent's working directory (see [`abapfs.acp.defaultWorkingDirectory`](#agent-chat-settings-reference)), and their output is returned to the agent. SAP folders are virtual, so shell commands can't see them.

## Editing ABAP code

Ask for the change in plain words, for example:

> _In ZCL_DEMO, make GET_DATA return an empty table when the key is initial. Then check syntax and activate._

A typical agent flow with the ABAP FS tools is:

1. Locate the object (`abapfs_search_objects`, `abapfs_get_workspace_uri`).
2. Read the source (`abapfs_get_object_source`).
3. Edit with `replace_string_in_abap_object`. This saves an **inactive** version to SAP. ABAP FS handles the lock, and the transport request is the one you approve, either an existing one or a new one.
4. Check syntax (`get_abap_diagnostics`) and activate (`abapfs_activate_object`).

> Agents' own "edit file" tools often fail on SAP objects with "file does not exist", because they check the local disk first. If that happens, tell the agent to use `replace_string_in_abap_object`.

### Reviewing edits (Keep / Undo)

With `abapfs.editReview.enabled` on, these ABAP edits can be reviewed in VS Code: every edit made through `replace_string_in_abap_object` (by Agent Chat, Copilot or any MCP client), and every edit an Agent Chat agent makes with its own file edit tools.

- The edited object opens, with added and changed lines highlighted.
- A **Keep | Undo | Show Changes** line appears above the first change, and the same actions are in the editor title bar.
- **Keep** accepts the edits and removes the highlights.
- **Undo** writes the source from before the agent's first pending edit back to SAP, as an inactive version. If you changed the file yourself since then, you are asked first.
- **Show Changes** opens a diff between the original and the current source.

Review is per file. Several edits to the same object are combined into one review, and edits to different objects are tracked separately, even when the agent makes them in parallel.

Edits are in SAP as soon as they are made. Review only decides whether you keep them; it doesn't hold them back.

## Switching agents and restarting

- **Connect** while another agent is connected asks whether to switch. Switching disconnects the current agent and clears the panel.
- **Restart** stops and restarts the current agent, for example after changing its settings or logging in again.
- **Disconnect** stops the agent process. The conversation stays in that agent's history.

# Agent Chat Settings Reference

All settings are in VS Code Settings (`Ctrl+,`). Search for `abapfs.acp`.

## Agent Chat settings

| Setting | Default | What it does |
| ------- | ------- | ------------ |
| `abapfs.acp.enabled` | `true` | Turns Agent Chat on. When off, the panel is hidden and no agent runs. Turning it off stops running agents. |
| `abapfs.acp.agents` | `{}` | The agents you can connect to, keyed by display name. Each entry has `command` (required), `args` and `env`. **Add Agent** fills this in for you. See [Setup](setup.md#editing-agents-in-settingsjson). |
| `abapfs.acp.provideMcpServer` | `false` | Hands the ABAP FS MCP server, and with it all ABAP FS tools, to every agent session, starting the server when needed. See [ABAP FS Tools for Agents](#abap-fs-tools-for-agents-mcp). |
| `abapfs.acp.autoApprovePermissions` | `ask` | `ask`: every permission request from the agent shows a picker. `allowAll`: allows everything automatically. |
| `abapfs.acp.defaultWorkingDirectory` | `""` | Local folder the agent process starts in, also used for its terminal commands. When empty, it's the first local (non-SAP) workspace folder, or a private ABAP FS folder if the workspace only has SAP systems. Other local workspace folders are offered as additional directories when the agent supports ACP multi-root sessions. SAP folders remain virtual and are provided through the ABAP FS context and tools. |
| `abapfs.acp.logTraffic` | `false` | Logs every ACP message to the **ABAP FS Agents Traffic** output channel. Useful for troubleshooting; it includes prompts and file contents. |

## Related settings

| Setting | Default | What it does for Agent Chat |
| ------- | ------- | --------------------------- |
| `abapfs.editReview.enabled` | `false` | Keep / Undo review in VS Code for ABAP edits made through `replace_string_in_abap_object` or by the agent's own file edit tools. See [Reviewing edits](using.md#reviewing-edits-keep--undo). |
| `abapfs.mcpServer.port` | `4847` | Port of the ABAP FS MCP server that agents use. |
| `abapfs.mcpServer.apiKey` | `""` | Optional key for the MCP server. With `provideMcpServer` on, ABAP FS passes it to the agent automatically. |
| `abapfs.mcpServer.exposeEditTool` | `true` | Offers the `replace_string_in_abap_object` edit tool to agents and MCP clients. Turn off for read-only ABAP FS tools; agents can still edit with their own file tools. Applies to new sessions. |
| `abapfs.mcpServer.autoStart` | `false` | Starts the MCP server when VS Code starts. It's not needed for Agent Chat with `provideMcpServer` on, because the server is started when an agent connects. |

## Where settings are stored

- Agents added with **Add Agent** go to your **user** settings, unless `abapfs.acp.agents` is already set in the workspace; then they go to the workspace.
- `abapfs.acp.agents` replaces as a whole: an entry in workspace settings hides all agents from user settings. Keep your agents in one place.
- Conversation labels for history are stored per workspace.

## Example

```json
{
  "abapfs.acp.enabled": true,
  "abapfs.acp.provideMcpServer": true,
  "abapfs.editReview.enabled": true,
  "abapfs.acp.autoApprovePermissions": "ask",
  "abapfs.acp.agents": {
    "Claude Code": {
      "command": "npx",
      "args": ["-y", "@agentclientprotocol/claude-agent-acp@latest"],
      "env": {}
    }
  }
}
```

# ABAP FS Tools for Agents (MCP)

Agents get the ABAP FS tools (search, read, edit, activate, unit tests, ATC, SQL, transports, debugging and more) through the ABAP FS [MCP server](#mcp-server-for-external-ai-tools). There are two ways to set this up:

| | Automatic: `abapfs.acp.provideMcpServer` | Manual: in the agent's own config |
| --- | --- | --- |
| Setup | One setting in VS Code | Edit the agent's MCP config file |
| Works for | Agents that accept MCP servers from the client (most do) | Every MCP-capable agent |
| Tools available | Only in Agent Chat sessions | Also when you use the agent outside VS Code (VS Code must still be open) |
| Server start | Started automatically when an agent connects | Start it yourself, or set `abapfs.mcpServer.autoStart` |

Use **one** of them per agent. With both, the agent sees every tool twice.

## Automatic: provideMcpServer

```json
{
  "abapfs.acp.provideMcpServer": true
}
```

When a session is created, loaded or resumed, ABAP FS:

1. Starts the MCP server on `abapfs.mcpServer.port` (default `4847`) if it isn't running.
2. Adds a server named `abap-fs` to the session's `mcpServers`, using one of two transports:

### Over HTTP

If the agent says during the ACP handshake that it accepts HTTP MCP servers (`mcpCapabilities.http`), it gets the URL directly:

```text
http://localhost:4847/mcp
```

With `abapfs.mcpServer.apiKey` set, the matching `Authorization: Bearer <key>` header is sent along.

### Over stdio (bridge)

ACP only guarantees stdio MCP servers, so agents that don't announce HTTP support get a small **stdio bridge** instead. It's bundled with ABAP FS and runs on VS Code's own Node.js runtime, so nothing extra needs to be installed. The agent starts it like any local MCP server; the bridge relays every message to the HTTP server and passes on the API key if one is set.

The **ABAP FS Agents** output channel shows which transport was used:

- `Passing ABAP FS MCP server to agent over HTTP: ...`
- `Agent did not advertise mcpCapabilities.http over ACP; passing ABAP FS MCP through the stdio bridge to ...`

## Manual: add ABAP FS to the agent's config

Use this when the agent ignores MCP servers sent by the client (some do), or when you also want the tools outside Agent Chat. Turn `abapfs.acp.provideMcpServer` **off** for that agent's sessions to avoid duplicate tools.

**1. Start the MCP server:** run **ABAP FS: Start MCP Server**. This also turns on `abapfs.mcpServer.autoStart` for this workspace. The notification shows the URL; the default is `http://localhost:4847/mcp`.

**2. Add it to the agent.** Check your agent's documentation for the exact format. Common examples:

**Claude Code:**

```bash
claude mcp add --transport http abap-fs http://localhost:4847/mcp
```

With an API key:

```bash
claude mcp add --transport http abap-fs http://localhost:4847/mcp --header "Authorization: Bearer your-secret-key"
```

**Gemini CLI**, in `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "abap-fs": {
      "httpUrl": "http://localhost:4847/mcp"
    }
  }
}
```

**Agents that take a URL**, for example in an `mcpServers` / `mcp.json` file:

```json
{
  "mcpServers": {
    "abap-fs": {
      "url": "http://localhost:4847/mcp",
      "headers": { "Authorization": "Bearer your-secret-key" }
    }
  }
}
```

Leave out `headers` when no API key is set.

**Agents that only support stdio MCP servers:** run the bundled bridge with Node.js. For example, in Codex's `~/.codex/config.toml`:

```toml
[mcp_servers.abap-fs]
command = "node"
args = ["<extension folder>/client/dist/mcpStdioBridge.js", "http://localhost:4847/mcp"]
env = { ABAPFS_MCP_TOKEN = "your-secret-key" }
```

- `<extension folder>` is the installed ABAP FS extension, for example `~/.vscode/extensions/murbani.vscode-abap-remote-fs-<version>`. The folder name changes with every extension update, so update the path after updating ABAP FS.
- `ABAPFS_MCP_TOKEN` is only needed when `abapfs.mcpServer.apiKey` is set.
- Any Node.js 18 or later works.

**3. Restart the agent** in Agent Chat (**Restart** in the panel's `...` menu) so it reads its new config.

## Which tools are there

The same tools GitHub Copilot gets in VS Code. See [MCP Server - Available Tools](../mcp-server.md#available-tools). The most important ones for agents:

| Tool | Use |
| ---- | --- |
| `abapfs_search_objects` | Find objects by name pattern |
| `abapfs_get_workspace_uri` | Get the `adt://` URI of an object for editing |
| `abapfs_get_object_source` | Read source code |
| `replace_string_in_abap_object` | Edit ABAP source (find and replace), saved as inactive |
| `get_abap_diagnostics` | Syntax check after an edit |
| `abapfs_activate_object` | Activate edited objects |
| `abapfs_run_unit_tests` | Run ABAP unit tests |

Tools need a connected SAP system, so connect before you start the agent.

# Agent Chat Troubleshooting

Start with the logs. Both are in the panel's `...` menu:

- **Show Log** (**ABAP FS Agents** output channel): agent start, connection, file requests and MCP hand-over, plus the agent's own error output.
- **Show Protocol Traffic** (**ABAP FS Agents Traffic**): every ACP message, after you turn on `abapfs.acp.logTraffic`. It contains prompts and file contents, so be careful when sharing it.

## The panel doesn't appear

- Check that `abapfs.acp.enabled` is on. It's on by default, so look for a user or workspace setting that turned it off.
- Look in the secondary side bar (right side). If it's closed, use **View → Appearance → Secondary Side Bar**, or run **ABAP FS Agents: Open Chat**.

## Agent fails to connect

**"Failed to connect" right away, or the agent exits immediately**

- Run the agent's command in a terminal, for example `npx -y @agentclientprotocol/claude-agent-acp@latest`. A working ACP agent starts and then waits silently for input; stop it with `Ctrl+C`. Any error you see there is the real problem.
- `npx` not found: install Node.js, then restart VS Code so it picks up the new `PATH`.
- Network or registry errors from npm: configure npm for your proxy or internal registry, or install the agent globally and use its command instead of `npx`.

**Connecting takes very long the first time**

The first start of a built-in agent downloads it from npm. Later starts are faster.

**The agent connects but every prompt fails with an authentication error**

The agent isn't logged in to its AI provider. Log in the way that agent expects, for example by running the agent's CLI once in a terminal, or set its API key in the agent's `env` in `abapfs.acp.agents`. Then use **Restart**.

**It worked before, now it doesn't**

With `@latest`, a new agent version may have changed its command-line flags. Check the agent's release notes, or pin a known-good version in `abapfs.acp.agents`.

## Agent doesn't see ABAP FS tools

1. **Is `abapfs.acp.provideMcpServer` on?** It's off by default. Turn it on, then start a **New Chat**: the tools are passed when a session is created.
2. **Did the MCP server start?** Show Log should contain `Passing ABAP FS MCP server to agent over HTTP` or `... through the stdio bridge`. If it says `ABAP FS MCP server is not running; continuing without it`, run **ABAP FS: Start MCP Server** and look at the **ABAP FS** output channel. The usual cause is that port `4847` is already in use; change `abapfs.mcpServer.port`.
3. **Is a SAP system connected?** Connect with `ABAP FS: Connect to an ABAP system` before starting the agent.
4. **Does the agent ignore client-provided MCP servers?** Some agents accept the `mcpServers` list from the client and then don't use it. If the log shows the server was passed but the agent still has no `abapfs_*` tools, add ABAP FS to the agent's own MCP config instead, and turn `provideMcpServer` off. See [Manual setup](mcp.md#manual-add-abap-fs-to-the-agents-config).
5. **Stdio bridge errors:** the agent starts the bridge itself, so its messages, which start with `abap-fs mcp bridge:`, end up wherever that agent logs its MCP servers. `401` means the API key doesn't match `abapfs.mcpServer.apiKey`, and `ECONNREFUSED` means the MCP server isn't running.

## The agent sees every tool twice

ABAP FS is configured both through `provideMcpServer` and in the agent's own MCP config. Remove one of them.

## Edits fail with "file does not exist"

The agent used its built-in edit tool, which checks the local disk. SAP objects only exist virtually, so that check fails. Tell the agent to use `replace_string_in_abap_object`, or add that to your agent's instructions file (for example `CLAUDE.md` or `AGENTS.md` in the working directory).

## Shell commands, grep or glob find no SAP objects

Expected: SAP systems are not on disk. Ask the agent to use `abapfs_search_objects` and `abapfs_search_object_source` instead.

## Edits don't show Keep / Undo

- Check that `abapfs.editReview.enabled` is on.
- Only ABAP objects are tracked, not local files.
- Edits are tracked when they go through `replace_string_in_abap_object` or the agent's own file tools in Agent Chat. Edits an external MCP client makes with its own tools outside ABAP FS can't be seen.

## History is empty or a chat can't be reopened

- History is shown only while an agent is connected, and only that agent's conversations.
- The agent has to support listing sessions. Reopening needs load or resume support. Some agents keep history only for the same working directory, so keep `abapfs.acp.defaultWorkingDirectory` stable.

## Permission prompts keep appearing

Choose the agent's _Always allow_ option where it offers one, or set `abapfs.acp.autoApprovePermissions` to `allowAll`. That approves everything, including shell commands.

## Reporting a problem

Include the **ABAP FS Agents** log, the agent name and version, and your VS Code and ABAP FS versions. Remove system names, users and any other sensitive data first.

# ABAP Language Model Tools (AI Assistant Features)

Language Model Tools are the built-in capabilities that GitHub Copilot uses automatically when you ask it questions in chat. You don't call these tools yourself — Copilot selects and runs the right tool based on what you ask.

**How to open Copilot Chat:** `Ctrl+Shift+I` (new chat) or `Ctrl+L` (inline chat)

Make sure you are in **Agent mode** (not Ask or Edit) for full tool access.

## Connection Requirement

Most tools require an active SAP connection. When no SAP system is connected, tools are hidden from Copilot to save context tokens. The **abapfs_search_documentation** tool is always available regardless of connection status — use it to ask about features and setup.

Connect to a SAP system (`Ctrl+Shift+P` → **ABAP FS: Connect to an ABAP system**) to enable all available SAP tools.

## How it works

When you type a question, Copilot picks the appropriate tool behind the scenes:

| What you ask | Tool Copilot uses |
|---|---|
| "Where is BAPI_USER_GET_DETAIL used?" | `abapfs_find_usages` |
| "Show me the code for ZCL_MY_CLASS" | `abapfs_get_object_source` |
| "Find all classes with 'pricing' in the name" | `abapfs_search_objects` |
| "Create a new class ZCL_TEST" | `abapfs_create_object` |
| "Run ATC on ZTEST_PROG" | `abapfs_run_atc_analysis` |

## Available Tools

### Search & Navigation

1. **abapfs_search_objects** — Search for objects by name pattern using wildcards (e.g. `Z*PRICING*`, `BAPI_USER*`). Copilot can also pass an optional `intent` describing what it is looking for; see [Searching by intent](#searching-by-intent)
2. **abapfs_get_object_source** — Read active or inactive source code from any ABAP object. Use `methodName` to extract a single method (e.g. "Show me the FACTORY method from CL_SALV_TABLE")
3. **abapfs_search_object_source** — Search for text within source code; supports regex and can list all methods in a class. Also takes an optional `intent`; see [Searching by intent](#searching-by-intent)
4. **abapfs_get_object_info** — Get metadata about an object (type, line count, cache status)
5. **abapfs_batch_get_lines** — Read active or inactive source code from multiple objects in one call
6. **abapfs_get_object_by_uri** — Access an object directly using its ADT URI path
7. **abapfs_find_usages** — Find all places where an object, method, or symbol is referenced. With `includeSnippets`, an optional `intent` can hide references whose snippets do not fit; see [Searching by intent](#searching-by-intent)
8. **abapfs_get_connected_systems** — List the SAP system connection IDs currently active in VS Code

#### Searching by intent

`abapfs_search_objects` takes an optional `intent`: a one-sentence description of the operation or purpose Copilot is looking for, such as _"Find the function module that locks a user account"_. Copilot leaves it out when it already knows the object name.

The search itself is unchanged: SAP's ADT service matches the name pattern. When you have turned on a [System One engine for object search](decision-models.md#use-jev-or-laya-in-copilot-tools), the matches are then scored against the intent by Jev or Laya, and only the objects that score well are returned to Copilot. Fewer results means less text in the model's context.

Without an engine selected, or with no intent, the tool returns the ADT results as before. If the engine is unreachable or fails for any reason, the original ADT results are returned; a failure never fails the search. See [Use Jev or Laya in Copilot tools](decision-models.md#use-jev-or-laya-in-copilot-tools) for setup, the settings, what is sent, and how the cutoff works.

`abapfs_search_object_source` and `abapfs_find_usages` take the same optional `intent`, each with its own engine and cutoff setting. They judge ABAP source, not just names: source search judges each match with its context lines, and find usages judges each reference by its source snippet, so it only applies when Copilot asks for snippets (`includeSnippets`). With Jev those lines of source are sent to TypeSafe, so both are off by default.

#### Incomplete results

ADT returns at most `maxResults` objects (20 by default). The tool asks for one more than that. When more objects match, the result says the list is incomplete and suggests narrowing the pattern, adding types, or raising `maxResults`. This note appears whether or not a System One engine is used.

### Object Management

9. **abapfs_create_object** — Create new ABAP objects (classes, reports, function groups, etc.). Note: transport dialogs still appear during creation.
10. **abapfs_get_object_url** — Generate a SAP GUI WebGUI URL for an object (useful for browser automation)
11. **abapfs_get_workspace_uri** — Get the VS Code `adt://` URI for an object (needed before editing it)
12. **abapfs_open_object** — Open an object in the VS Code editor
13. **abapfs_activate_object** — List inactive objects with backend activation URLs and resolvable ABAP FS workspace URIs, activate a selected URL batch, then verify that the objects are no longer inactive

### Code Quality & Testing

14. **abapfs_run_unit_tests** — Run ABAP unit tests and show results in the Testing panel
15. **abapfs_create_test_include** — Create a unit test class include for an existing class
16. **abapfs_run_atc_analysis** — Run ATC (ABAP Test Cockpit) code quality checks on an object
17. **abapfs_get_atc_highlights** — Read the current ATC warning/error highlights visible in the editor
17a. **abapfs_run_class** — Run an allowlisted console class and return its output. Off by default; see [Class Run Tool](#class-run-tool)

### Transport & Text

18. **abapfs_manage_transports** — Get transport details, list user transports, compare transports. Falls back to direct SQL on older systems.
19. **abapfs_get_object_transport_status** — Read the current transport-lock status for exactly one ABAP object. Returns locked, not locked, or local details; it is read-only and does not accept bulk input.
19a. **abapfs_set_transport_for_next_object_save** — Arm a short-lived, user-approved transport for the next save of one exact `adt://` resource. The choice is revalidated at the write boundary; it never silently chooses another request.
20. **abapfs_manage_text_elements** — Read, create, or update text elements in programs, classes, or function groups. READ works on all systems; CREATE/UPDATE requires a newer system.

### Data & SQL

21. **abapfs_run_sql_query** — Run ABAP SQL queries and display results in an interactive table view
22. **abapfs_get_sql_syntax** — Get ABAP SQL syntax rules (Copilot calls this before writing queries to avoid syntax errors)
23. **abapfs_workbook_cell_settings** — Read or set the cell names, system markers and row limits of an [SAP Data Workbook](#sap-data-workbooks-sapwb) (`.sapwb`); notebook editing tools cannot set them

### Diagrams

24. **abapfs_create_mermaid_diagram** — Generate and display flowcharts, sequence diagrams, ER diagrams, and more
25. **abapfs_validate_mermaid_syntax** — Check Mermaid diagram code for syntax errors
26. **abapfs_get_mermaid_documentation** — Retrieve Mermaid syntax reference for a specific diagram type
27. **abapfs_detect_mermaid_diagram_type** — Auto-detect the type of a Mermaid diagram from its code

### Runtime Analysis

28. **abapfs_analyze_dumps** — List and analyze ST22 runtime errors
29. **abapfs_analyze_traces** — Analyze performance traces; detects bottlenecks automatically
30. **abapfs_get_version_history** — View version history, retrieve source code at a past version, or compare two versions of an object

### Debugging

31. **abapfs_manage_debug_session** — Start or stop an ABAP debugging session
32. **abapfs_manage_breakpoints** — Set or remove breakpoints (supports conditions)
33. **abapfs_step_debugger** — Step over, step into, step return, or continue execution
34. **abapfs_inspect_variable** — Inspect variable values and internal table contents during a debug session
35. **abapfs_get_debug_stack** — View the current call stack
36. **abapfs_get_debug_status** — Check whether a debug session is active

### System & Extension

37. **abapfs_get_sap_system_info** — Get SAP system details: client, release, system type (S/4HANA vs ECC), timezone. Results are cached for 24 hours. Use the **Refresh SAP System Info Cache** command to clear the cache.
38. **abapfs_search_documentation** — Search the ABAP FS extension documentation and settings reference
39. **abapfs_export_adt_discovery** — Export the full ADT discovery tree from a connected SAP system to markdown files for API investigation
40. **abapfs_manage_subagents** — Configure AI subagents that delegate tasks to cheaper/faster models to reduce API costs
41. **abapfs_manage_heartbeat** — Control the background heartbeat monitoring service (add monitoring tasks, set reminders, check status)

### Repository Comparison

42. **abapfs_list_repository_workflows** — List persistent repository comparison workflows and their current status
43. **abapfs_get_repository_workflow** — Read selected workflow state, criteria, summaries, a filtered artifact page, or a bounded per-object raw/formatted diff
44. **abapfs_create_repository_workflow** — Create a source-to-target comparison between two connected systems
45. **abapfs_update_repository_workflow_criteria** — Update discovery scope and invalidate earlier derived results
46. **abapfs_run_repository_workflow_step** — Run discovery, rebuild inventory comparison, or compare selected source
47. **abapfs_open_repository_workflow** — Open or focus the Repository Comparison Workflow webview
48. **abapfs_prepare_repository_assisted_apply** — Prepare a non-mutating, safety-reviewed assisted-apply plan
48a. **abapfs_apply_repository_workflow_object** — Stage and save every applicable changed text resource for one eligible object from the workflow's user-saved Copilot selection, using an explicit user-directed transport choice and inactive-source verification. It persists the complete attempt and returns its ID.
48b. **abapfs_record_repository_workflow_object_activation** — Persist verified activation success or failure for one apply attempt and its exact object URL set. Success marks the selected object done.

See [Repository Comparison](#repository-comparison) for the complete workflow and safety boundaries.

### Documentation

49. **abapfs_build_test_documentation** — Generate a Word document from Playwright test screenshots, organized by scenario

# Class Run Tool

The `abapfs_run_class` tool lets AI assistants (Copilot, Agent Chat and MCP clients) run ABAP console classes — classes that implement `IF_OO_ADT_CLASSRUN` — and read their output. It works like **Run** in ADT, without needing the class to be open in the editor.

The tool is off by default. Each class must be allowed for each system before it can run.

These settings only apply to the AI tool. The **ABAP FS: ABAP Run console application** command you run yourself works as before.

## Setup

Add the settings to your **User Settings** (`Ctrl+Shift+P` → **Preferences: Open User Settings (JSON)**). Workspace settings are ignored, so a workspace you open cannot turn the tool on.

```json
{
  "abapfs.classRun.enabled": true,
  "abapfs.classRun.allowedClasses": {
    "dev100": ["ZCL_DEMO_REPORT", "ZCL_DATA_FIX"]
  }
}
```

- **Connection IDs** are the system names you see in ABAP FS, such as `dev100`.
- **Class names** must be exact, ignoring case. Wildcards are not supported: every class is approved one by one, and new classes can't run until you add them.
- **Systems without an entry**, or with an empty list, allow no classes at all.

The AI must name one exact class.

**When changes take effect**

- **Turning the tool on or off:** Copilot picks it up straight away. For MCP clients (including Agent Chat agents), restart VS Code, then start a new session in your MCP client so it sees the updated tool list.
- **Allowed classes and wait time:** apply to the next run. No restart needed.

## Running a Class

Ask in chat, for example:

> *"Run ZCL_DEMO_REPORT on dev100 and summarise the output."*

The class runs in SAP with your user and authorizations. It runs the **active** version; save and activate your changes first.

## Long-Running Classes

ABAP FS waits up to `abapfs.classRun.inlineWaitSeconds` (default 10 seconds, up to 11 minutes) for the class to finish:

- **Finishes in time:** the AI gets the output straight away.
- **Still running:** the AI gets a **run ID** and can ask for the result later, on the same connection. The class keeps running; nothing is stopped.

The AI should check the run ID rather than starting the class again. Each status check tells it how long the class has been running, or how long it took once finished. Results are kept in memory for 90 minutes after the class finishes; at most 20 are kept, and at most 10 classes can be running at once. Reloading VS Code loses all run IDs; classes already started in SAP may still finish. Output longer than 200,000 characters is truncated.

## Safety

- **Production systems are blocked.** ABAP FS uses the client category reported by SAP. If the category starts with `P`, or ABAP FS cannot read the client details, the class does not run. There is no override.
- **Allowlist only what you trust.** A class can change data. Allowing a class name does not limit what its code does, so be careful when the AI can also edit that class.
- **Failed runs are not retried.** The AI gets SAP's error message and the HTTP status. If a run fails, the class may already have done some of its work. Check before running it again.
- **You approve what runs.** When the tool is off or a class isn't allowed, the AI is told to ask you.
- **Disabling the tool** blocks new runs and status checks straight away, including from MCP clients that still list the tool until you restart. Classes already running in SAP are not stopped.

## Settings

| Setting | Default | Description |
|---|---|---|
| `abapfs.classRun.enabled` | `false` | Make the tool available to AI assistants |
| `abapfs.classRun.allowedClasses` | `{}` | Classes allowed per connection ID |
| `abapfs.classRun.inlineWaitSeconds` | `10` | Seconds (10–660) to wait before returning a run ID |

# Decision Models: Jev and Laya

A decision model does not write an explanation or generate code. It answers a structured
question about text with probabilities that software can use directly.

ABAP FS supports two of them, and they speak the same protocol:

- **Jev**, a hosted service from TypeSafe AI.
- **Laya**, an open-source model you run yourself.

Both are optional, and nothing calls either one unless you choose to. Each provides a
playground where you can try it with your own text, files, and ABAP objects. You can also
turn on [Jev or Laya for object search, find usages, and source search](#use-jev-or-laya-in-copilot-tools), which is off by
default.

## Choose an engine

| | Jev | Laya |
| --- | --- | --- |
| Setup | An API key | Install and keep a local server running |
| Where your text goes | To TypeSafe | Nowhere; it stays on your machine |
| Cost | Billed by TypeSafe per request | Free |
| Speed | Fast | A second or more per question without a GPU |
| Answer quality | Stronger, including questions with many options | Weaker out of the box |

If you only want to try the idea, Jev takes minutes and gives better answers. If your
organization will not allow SAP source code to leave the network, Laya is the option that
can work at all.

Configuring both is supported. Each gets its own command and its own panel, so you can keep
both open and compare answers on the same state.

!!! tip "Not sure yet?"
    Run **ABAP FS: About Jev and Laya** from the Command Palette. It summarizes both, shows
    which are configured, and gives the exact commands to enable each. It is always
    available, even when neither engine is configured.

## Set up Jev

You need your own TypeSafe API key, in the `TYPESAFE_API_KEY` environment variable.

=== "PowerShell"

    ```powershell
    $env:TYPESAFE_API_KEY = "your-key"
    ```

=== "macOS or Linux"

    ```bash
    export TYPESAFE_API_KEY="your-key"
    ```

Set `TYPESAFE_BASE_URL` as well if TypeSafe has given you a different endpoint. It is
optional and the hosted API is used when it is unset.

!!! warning "Data is sent to TypeSafe"
    The state, question, options or criteria, selected model, and attachment contents are
    sent to TypeSafe when you select **Ask Jev**. Do not submit SAP source code or other
    private data unless your organization permits sending it to TypeSafe.

## Set up Laya

Laya runs as a local HTTP server that speaks the same protocol as Jev. ABAP FS only talks to
it; installing and running it is yours to manage.

Install it and start the server:

```bash
pip install "laya[serve]"
laya-serve
```

The first start downloads model weights, so allow a few minutes.

!!! warning "The server binds every interface by default"
    `laya-serve` listens on port 8000 and, unless you tell it otherwise, binds `0.0.0.0`,
    which reaches it from anywhere that can route to your machine. Set `LAYA_HOST` to
    `127.0.0.1` before starting it if only VS Code on the same machine needs it.

Then point ABAP FS at it:

=== "PowerShell"

    ```powershell
    $env:LAYA_BASE_URL = "http://127.0.0.1:8000"
    ```

=== "macOS or Linux"

    ```bash
    export LAYA_BASE_URL="http://127.0.0.1:8000"
    ```

If you protect the server with a bearer token, set `LAYA_API_KEY` to the same value.
Otherwise leave it unset.

`LAYA_BASE_URL` is deliberately separate from `TYPESAFE_BASE_URL`, so pointing one engine
somewhere else never redirects the other.

!!! info "Laya is weaker out of the box"
    Its authors describe it as a base to fine-tune rather than something to trust
    unmodified. Expect noticeably worse answers on yes-or-no questions and on questions with
    more than about twenty options. Describing your options and criteria carefully matters
    more here than it does with Jev.

## Restart VS Code

Environment variables are read when VS Code starts. After setting one, close every VS Code
window and start it again from the configured environment, or the command will stay hidden.
The variable names are case-sensitive on macOS and Linux.

## Open a playground

Open the Command Palette (`Ctrl+Shift+P`) and run one of:

**ABAP FS: Ask Jev**

**ABAP FS: Ask Laya**

Each command appears only when its engine is configured. Neither playground requires a SAP
connection unless you want to attach an ABAP object.

## Ask a question

1. Enter the **State** the model should evaluate. Any text is accepted, including JSON text.
2. Choose a **Question type**.
3. Write one focused **Question** about the state.
4. Define the available options or criteria.
5. Optionally set a model, change the timeout, or set a token budget.
6. Select **Ask Jev** or **Ask Laya**.

Leave **Model** empty to accept the default. Jev then uses TypeSafe's current `jev-latest`
model. Laya routes to a checkpoint based on the language it detects, which you can override
by naming `english`, `multilingual`, or `typed-decisions`.

### Token budget (Laya only)

Laya reads only as much of the state as its token budget allows and silently drops the
rest, so the panel offers a **Token budget** field.

Leave it empty to accept the checkpoint default, which is the fastest option and enough for
a short state. Raise it, up to 8192, when the answer reports that the state was truncated.
A larger budget reads more of a long state and takes longer.

Jev sizes its own context and has no equivalent field.

## Choose the right question type

### Choice

Use Choice when the model should select one option from a defined set.

For example, given an ABAP object description, you could ask which category fits best and
provide `business`, `technical`, and `generated` as options. Option descriptions are
optional but useful when a short label is ambiguous.

The result shows:

- The option that was chosen
- The confidence in that choice
- The probability assigned to every option

Confidence and the selected option's probability are related but not identical. Confidence
summarizes how strongly the complete distribution favors one option.

### Noul

Use Noul for a yes-or-no judgment.

For example: _"Do these two classes behave differently?"_

The model returns the probability that the answer is **Yes**. The playground displays the
more likely answer as **leans Yes** or **leans No**, together with its probability. Noul
does not have a separate confidence value.

### Score

Use Score to measure degree along ordered, clearly described levels. Do not use it for a
simple yes-or-no question.

For example, to judge how different two classes are, define:

0. No meaningful difference
1. Small non-behavioral differences
2. Significant behavioral differences

The model returns a weighted position across the levels, so the score can be fractional. If
the level probabilities are 86% for level 0, 10% for level 1, and 4% for level 2, the result
is:

```text
0 × 0.86 + 1 × 0.10 + 2 × 0.04 = 0.18
```

The playground displays this as **scored 0.18 / 2**. It also shows distribution confidence,
which indicates how concentrated the probabilities are across the levels.

## Attach files and ABAP objects

Place the cursor where the attachment should appear in the State field, then select:

- **Add file** to choose a local text file.
- **Add ABAP object** to choose a connected SAP system, search for an object, and attach
  its source.

The playground inserts a placeholder into the State field. The placeholder is replaced with
the attachment content only when the request is sent. Each attachment displays its
character count, along with an approximate expanded-state character count.

## Request limits

Jev limits tokens rather than characters, so ABAP FS does not reject a Jev request based on
character count alone. Around 80,000 expanded characters may exceed the context limit, but
the actual token count depends on the content and question. If TypeSafe rejects an oversized
request, reduce the state or attach a smaller section.

Laya publishes exact limits, and ABAP FS refuses a request that breaks one before sending
it:

- 50,000 characters of state, measured on the serialized text
- 64 questions in one request
- 100 options in one Choice question
- 32 levels in one Score question
- 512 options and score levels added up across all questions

A request must also have a state; Laya rejects an empty one.

## Read the result

The default result view shows the selected answer, probabilities, confidence where
available, model version, and token usage.

When the model did not read the whole state, the result says so and reports how many tokens
were dropped. Raise the token budget or shorten the state before trusting that answer.

Select **Show raw output** to inspect the complete structured response in a popup. This is
useful when you need exact values beyond the visual summary.

## If an engine is unavailable

The playground reports a clear message when:

- The credential is missing or rejected, naming the variable to check
- The engine cannot be reached, which for Laya usually means the local server is not running
- The request times out or is rate-limited
- The state exceeds the engine's limit

Both engines are optional. These failures do not affect SAP connections or other ABAP FS
features.

## Use Jev or Laya in Copilot tools

Three tools that Copilot uses can ask Jev or Laya to keep only the results that fit what
Copilot is looking for, so Copilot reads a short list instead of every result. Each is off by
default and is turned on separately.

| Feature | Tool | What is judged |
| --- | --- | --- |
| `search` | `abapfs_search_objects` | Each candidate object's name, type, and description |
| `findUsages` | `abapfs_find_usages` | The source snippet of each reference |
| `searchSource` | `abapfs_search_object_source` | Each matched line with its surrounding lines |

In each case the SAP system finds the candidates first: ADT matches the name pattern, finds the
references, or the text search finds the matching lines. The engine then judges each candidate
against the `intent` Copilot supplied. The sections below describe object search in detail;
[find usages and source search](#find-usages-and-source-search) work the same way with the
differences noted there.

### Turn it on

1. Set up [Jev](#set-up-jev) or [Laya](#set-up-laya) and restart VS Code, as described above.
2. Open Settings and search for **System One**.
3. Under **Abapfs › System One: Features**, set `search`, `findUsages`, or `searchSource` to `jev`
   or `laya`. `Off` makes no model requests.
4. Optionally change the matching row under **Abapfs › System One: Cutoffs**.

```json
{
  "abapfs.systemOne.features": { "search": "jev", "findUsages": "jev", "searchSource": "Off" },
  "abapfs.systemOne.cutoffs": { "search": 0.5, "findUsages": 0.5, "searchSource": 0.5 }
}
```

Both settings are tables with one row per feature. Selecting an engine that is not configured
does not break the tool; it simply returns its normal results.

### When it runs

The engine is called only when all of these are true:

- An engine is selected for the feature.
- Copilot passed a non-blank `intent`. Copilot leaves it blank when it already knows what it
  wants.
- For object search, the search is not an exact name lookup. A pattern without wildcards that
  matches an object by name returns that object directly.
- For find usages, Copilot also asked for snippets (`includeSnippets`). Without snippets there
  is nothing for the engine to judge, so `intent` is ignored.

### What is sent

For object search, the System One model receives the intent, the requested object types, and
for each candidate its **name, type, and description**. It does not receive ABAP source code,
package names, URIs, or your connection details.

!!! warning "Find usages and source search send ABAP source"
    For these two features each question carries a few lines of ABAP source (the snippet or the
    matched line with its context), along with the object name and type and the intent. With
    Jev that source leaves your network and goes to TypeSafe. Use Laya, or leave these features
    off, if your organization does not allow that.

!!! warning "Jev sends this to TypeSafe"
    With Jev, the intent and candidate descriptions leave your network, as they do from the
    playground. Use Laya if that is not allowed. Your own object names and descriptions
    count as private data.

### How results are chosen

Candidates go to the engine in batches, one yes-or-no question per candidate: up to 20 per
batch for object search and up to 10 for the other two, whose questions carry more text. Each
answer is a probability. The tool then:

- Keeps candidates that score at or above the cutoff, best first for objects and references.
- Tells Copilot how many were hidden and that a call without `intent` shows them.
- Returns the original results, with a note, when no candidate reaches the cutoff.

The cutoff is the row for the feature in `abapfs.systemOne.cutoffs`, a number from 0 to 1 that
defaults to `0.5`.

| Cutoff | Effect |
| --- | --- |
| Lower (e.g. `0.3`) | Keeps more candidates, so fewer correct results are hidden. |
| `0.5` (default) | Balanced. Keeps borderline matches. |
| Higher (e.g. `0.7`) | Shorter lists, which helps when many similar results exist (for example a family of near-identical function modules). |

For object search the engine sees only names and descriptions, so it cannot tell what an
object does. A generic or missing description lowers the score, and two objects with the same
description score alike. Treat the result as a list of leads to inspect, not a verified answer.

### Find usages and source search

- **Find usages** judges each reference by the source snippet around it. Only the page being
  returned (`startIndex` plus `maxResults`) is judged, so paging works as before. References
  for which no snippet could be retrieved are kept and listed after the judged ones. A page of
  more than 100 references is not judged.
- **Source search** judges each match, including matches in enhancements, by the matched line
  and its context lines. An object whose matches are all hidden is left out, and the counts
  reflect what is shown. More than 100 matches are not judged.

### If the engine fails

The tool never fails because of the engine. If it is not configured, cannot be reached, times
out (the whole ranking has 2 minutes), is rate-limited, returns an unusable answer, or the
request is cancelled, the original results are returned unchanged.

### See what it did

Set the **ABAP FS** output channel to **Debug** (the gear icon in the Output panel, **Set
Log Level**). Each engine call logs a line before and after it, and one line listing every
candidate's score. The timestamps show how long each call took, which is typically a few
hundred milliseconds for object search and longer for the other two.

# AI Subagents for Optimized ABAP Development

AI Subagents are specialized AI assistants, each focused on one type of ABAP task (finding objects, reading code, running analysis, etc.). Instead of one general AI doing everything, subagents split work across focused specialists.

> **Availability:** Chat agents and subagents are enabled only while at least one SAP system is connected. Configure and connect a system before expecting the agents to appear in Copilot. General agents also need an enabled model; SAP testing agents additionally require the SAP Testing folder and their model configuration.

**Why this matters:**

- **Better results** — a dedicated code reviewer catches more issues than a general assistant juggling multiple goals
- **Longer conversations** — heavy operations run in separate context windows, so your main chat stays responsive
- **Lower cost** — simple tasks (search, read) use cheaper/faster models; complex tasks use smarter ones

## Available Subagents

ABAP FS provides one unified subagent system with **23 packaged agents**:

- **14 general ABAP agents**, individually configurable and individually enabled.
- **9 SAP testing agents**, available together when the SAP testing folder is ready.

The prompts are packaged with the extension under `client/media/agents`. ABAP FS does not create, rename, disable, or delete `.github/agents` files in your workspace.

| Agent | What it does | Tier |
|-------|-------------|------|
| `abap-orchestrator` | Routes tasks, writes all code, coordinates other agents | 3 (Premium) |
| `abap-code-reviewer` | Deep code review — security, performance, best practices | 3 (Premium) |
| `abap-usage-analyzer` | Where-used analysis, dependencies, change impact | 2 (Mid-tier) |
| `abap-quality-checker` | ATC analysis, unit tests, code health | 2 (Mid-tier) |
| `abap-historian` | Version history, transport requests | 2 (Mid-tier) |
| `abap-debugger` | Runtime debugging — breakpoints, stepping | 2 (Mid-tier) |
| `abap-troubleshooter` | Analyze dumps, traces, performance issues | 2 (Mid-tier) |
| `abap-data-analyst` | Query SAP tables, analyze data patterns | 2 (Mid-tier) |
| `abap-repository-assisted-apply` | Review, apply, verify, and activate one user-selected repository-workflow object | 2 (Mid-tier) |
| `abap-discoverer` | Find ABAP objects by name/pattern | 1 (Cheap/Fast) |
| `abap-reader` | Read and extract info from source code | 1 (Cheap/Fast) |
| `abap-creator` | Create new ABAP objects (shells) | 1 (Cheap/Fast) |
| `abap-visualizer` | Create diagrams from code | 1 (Cheap/Fast) |
| `abap-documenter` | Generate technical documentation | 1 (Cheap/Fast) |

`abap-repository-assisted-apply` is deliberately one-object and non-interactive. The parent agent
must pass one workflow ID, one saved object key, and the user's exact transport direction. The
worker cannot choose objects or transports, edit source, run the user-only bulk transport check,
process a batch, or retry a failure.

## How to Use Subagents

In GitHub Copilot Chat, type `@abap-orchestrator` to start, or invoke any enabled general agent directly. The orchestrator can call other enabled agents automatically as needed.

```
@abap-orchestrator analyze ZCL_ARTICLE_HANDLER and suggest improvements
```

For example, the orchestrator might:

1. Delegate "find related classes" → `abap-discoverer` (cheap, fast)
2. Delegate "read the code" → `abap-reader` (cheap, fast)
3. Delegate "usage analysis" → `abap-usage-analyzer` (mid-tier)
4. Synthesize findings and write recommendations itself (premium)

You can also invoke other enabled general agents directly with `@agent-name`. Disabled general agents are removed from agent discovery immediately. Testing agents appear only when the SAP testing folder is valid.

## Setup

Subagent settings are stored at **user level**. Model assignments use `abapfs.subagents.models`; general-agent visibility uses `abapfs.subagents.enabledAgents`. The deprecated `abapfs.subagents.enabled` setting is migrated for compatibility.

In normal usage, do not edit settings JSON manually. Use **ABAP FS: Set Models for Subagents** or the `abapfs_manage_subagents` tool.

### Step 1 — Configure models

Use **ABAP FS: Set Models for Subagents**, or ask Copilot to do it by calling `abapfs_manage_subagents` with `get_status`, `list_models`, and then `configure`.

```
Configure models for the general ABAP agents
```

Use the exact model names returned by `list_models`. The tier guidance is:

| Tier | Agents | Example models |
|------|--------|---------------|
| 1 — Cheap/Fast | discoverer, reader, creator, visualizer, documenter | Claude Haiku 4.5, Gemini 3 Flash |
| 2 — Mid-tier | usage-analyzer, quality-checker, historian, debugger, troubleshooter, data-analyst, repository-assisted-apply | GPT-4o, Claude Sonnet 4 |
| 3 — Premium | orchestrator, code-reviewer | Claude Sonnet/Opus 4.6, GPT-5.4 |

**Avoid assigning premium models to Tier 1 agents** — it eliminates the cost benefit without improving results for simple tasks.

### Step 2 — Enable subagents

Ask Copilot:

```
Enable subagents
```

General agents are enabled individually. You can pass selected `agentIds`, or omit them to enable all 14. Every agent being enabled must have an available model.

### Step 3 — Use the enabled agents

No extra ABAP FS delegation setting or workspace agent files are required. Once a general agent is enabled and has an available model, Copilot can invoke it immediately.

## Managing Subagents

All management is done through Copilot chat:

| What you want | What to ask |
|---------------|-------------|
| Check current status and guidance | `abapfs_manage_subagents` → `get_status` |
| See available models | `abapfs_manage_subagents` → `list_models` |
| Enable or disable selected general agents | `abapfs_manage_subagents` → `enable` or `disable` with `agentIds` |
| Enable or disable all general agents | Omit `agentIds` |
| Change selected models | `abapfs_manage_subagents` → `configure` |
| Validate active assignments | `abapfs_manage_subagents` → `validate` |
| See available tools | `abapfs_manage_subagents` → `list_tools` |

Enable/disable changes take effect immediately. Model changes also take effect immediately; no VS Code reload is required. After an extension update, startup reconciliation reapplies user-level models to the new packaged agent files automatically.

## Agent Ownership

Agent prompts, tool assignments, tiers, and descriptions are packaged and owned by ABAP FS. User control is provided through model assignments and per-general-agent enablement, not by editing workspace agent files.

## What to Be Aware Of

⚠️ **Model Availability**: Some models shown in the list may not work (e.g., "GPT-4o mini"). The system validates and auto-disables if errors are detected.

⚠️ **User-Level Settings**: Model assignments and general-agent visibility apply across workspaces for the user.

⚠️ **Frequently-Used Agents**: Agents like `abap-discoverer` and `abap-reader` get called often - using expensive models for these defeats the cost benefit

## Troubleshooting

### "Cannot enable subagents - missing models"
Every general agent in the requested `agentIds` must have an available model. Enabling all 14 requires all 14 general models. Testing agents are a separate all-or-nothing group when the testing folder is ready.

### Agent models are not taking effect
Run `get_status` to confirm the user-level assignment and active state. Model changes take effect without reload. After an extension update, wait for startup reconciliation to reapply the saved assignments.

### Subagents auto-disabled
This happens when a configured model is missing or unavailable. Use `list_models`, configure a currently available model, then enable the affected general agent again.

### Delegation not using custom agents
Run `get_status` to confirm the target general agent is enabled and has an available model. If it is disabled, ask Copilot to call `abapfs_manage_subagents` with `enable` and the agent's `agentIds`.

# AI Skills

Skills are built-in "cheat sheets" that Copilot reads automatically when your question or task matches their domain. They contain ABAP-specific knowledge — coding standards, performance rules, SAP navigation techniques — so you don't have to explain that context yourself.

Copilot only loads a skill's full content when relevant, so having many skills does not slow down unrelated conversations.

> **Availability:** ABAP FS skills are enabled only while at least one SAP system is connected. Before the first connection, they do not appear as slash commands and are not loaded automatically. Connect using **ABAP FS: Connect to an SAP system** to make them available.

Use **ABAP FS: Configure ABAP FS Skills** to control the general skills individually. They are all enabled by default; untick any skills you do not want Copilot to discover and choose **Save**. SAP Testing skills are managed separately and remain an all-or-nothing feature controlled by the SAP testing folder.

## Using Skills

**Automatic:** Skills load on their own when Copilot detects a match. Nothing to do.

**Manual:** Type `/` in the Copilot Chat input to see all skills as slash commands. Select one to invoke it explicitly, for example:

- `/clean-abap review this method`
- `/abap-research find the transaction for this screen`

## Available Skills

| Skill | Slash command | When it loads |
|---|---|---|
| [Clean ABAP](#clean-abap) | `/clean-abap` | Clean ABAP style, readability, and maintainability |
| [ABAP Code Review Helper](#abap-code-review-helper) | `/abap-code-review-helper` | Correctness, runtime-safety, security, and performance review |
| [Code Writing Process](#code-writing-process) | `/abap-code-writing` | Building any ABAP solution |
| [Performance (ECC)](#performance-ecc) | `/abap-performance-ecc` | Non-HANA systems (Oracle, DB2, MSSQL) |
| [Performance (HANA)](#performance-hana) | `/abap-performance-hana` | S/4HANA / HANA DB systems |
| [SAP Research](#sap-research) | `/abap-research` | Searching for objects, transactions, messages |
| [System Personality Report](#system-personality-report) | `/sap-system-personality-report` | Analyzing a system's custom code landscape |
| [SAP Customizing](#sap-customizing) | `/sap-customizing` | SPRO/IMG settings and configuration tables |
| [SAP Data Workbook](#sap-data-workbook) | `/sap-data-workbook` | Multi-step SAP data analysis |

---

### Clean ABAP

SAP's official [Clean ABAP Style Guide](https://github.com/SAP/styleguides) condensed into AI-optimized rules. Use it for style, readability, naming, modern syntax, structure, formatting, and maintainability. For a general report correctness review, use the ABAP Code Review Helper first.

### ABAP Code Review Helper

The primary review guidance for ABAP reports and other objects. It focuses on reachable correctness and runtime defects such as wrong results, dumps, unsafe database access, lost updates, locking issues, security risks, and performance problems. It reports supported findings rather than lists of passed checks; use Clean ABAP separately for style-focused findings.

### Code Writing Process

A structured process for building ABAP solutions: validate requirements → explore the system → plan architecture → research existing objects → design → write code. Prevents the AI from guessing at parameters or reimplementing standard SAP functionality that already exists.

### Performance (ECC)

Performance patterns for traditional databases (Oracle, DB2, MSSQL, MaxDB). Covers simple SQL, buffering, index usage, and internal table optimization. Copilot checks the system type automatically and loads this skill only on non-HANA systems.

### Performance (HANA)

Performance patterns for S/4HANA. Covers code pushdown, CDS views, AMDP, and complex SQL aggregations. Copilot checks the system type automatically and loads this skill only on HANA-based systems.

### SAP Research

Teaches Copilot to find anything in an unfamiliar SAP system — the way a senior developer would. Covers which metadata tables to query for what (TSTCT for transactions, T100 for messages, TADIR for all objects, DD03L for table fields), wildcard strategies, package clustering, and tracing error messages back to code.

### System Personality Report

Generates a structured overview of any connected SAP system: number of custom objects, most-developed business areas, recent dump activity, and more. Useful for quickly understanding an unfamiliar system.

### SAP Customizing

Teaches Copilot to navigate SPRO/IMG configuration. Uses systematic lookup procedures to trace from an SPRO activity to its storage tables (via `CUS_IMGACH`, `CUS_ACTH`, `CUS_ACTOBJ`), reverse-look up tables to their SPRO path, and resolve domain fixed values (`DD07T`).

### SAP Data Workbook

Teaches Copilot to create `.sapwb` files — VS Code notebooks combining ABAP SQL and JavaScript cells for multi-step SAP data analysis. See [SAP Data Workbooks](#sap-data-workbooks-sapwb) for details on the workbook feature itself.

## Skill settings

Skill availability is stored at user level in `abapfs.skills.enabledSkills`. A missing skill entry means enabled; the panel writes `false` for skills that you untick. The setting affects general ABAP FS skills only. Testing skills continue to use the SAP Testing feature gate and are not listed in the general skills panel.

The same setting applies to AI tools connected through the [MCP server](../mcp-server.md#skills): a skill you untick is hidden from them too.

# Heartbeat - Background Monitoring & Reminders

> ⚠️ **BETA FEATURE** - Please report any issues.

Heartbeat is a background service that runs an AI agent at a set interval to monitor your SAP systems and send you reminders. You configure what to watch; the agent checks it quietly in the background and only notifies you when something happens.

**Common uses:**

- "Alert me when new ST22 dumps appear in DEV"
- "Watch transport DEVK900001 until it's released"
- "Remind me tomorrow at 10am to review the batch job"

---

## Setup

Heartbeat settings are stored at the **workspace level** (`.vscode/settings.json`), not globally. Each project can have its own configuration.

### Step 1: Configure with Copilot (recommended)

You do not need to edit settings manually in most cases. Ask Copilot:

```
Set up heartbeat with model GPT-4o mini, every 5 minutes, and start it
```

Copilot uses the heartbeat tools to configure and start the service for you.

### Step 2: Manual settings (optional)

Open VS Code Settings (`Ctrl+,`) and add:

```json
{
  "abapfs.heartbeat.model": "GPT-4o mini",
  "abapfs.heartbeat.every": "5m",
  "abapfs.heartbeat.enabled": true
}
```

| Setting | Description | Default |
|---------|-------------|---------|
| `abapfs.heartbeat.enabled` | Enable/disable the service | `false` |
| `abapfs.heartbeat.model` | AI model for background checks — use a cheap model | Required |
| `abapfs.heartbeat.every` | Check interval (`"5m"`, `"1h"`, `"30s"`) | `"5m"` |
| `abapfs.heartbeat.activeHours` | Only run during these hours | `"08:00-18:00"` |
| `abapfs.heartbeat.maxConsecutiveErrors` | Auto-pause after N errors | `20` |

**Recommended models (cost-effective):**

- `GPT-4o mini` ⭐ most reliable for background tasks
- `Claude Haiku 4`
- `GPT-4o`

### Step 3: Start the service

Ask Copilot: `"Start the heartbeat service"`

Or set `abapfs.heartbeat.enabled` to `true` in settings — the service starts automatically.

### Step 3: Add tasks

Ask Copilot in plain language:

```
"Remind me tomorrow at 10am to review transport K900123"
"Monitor DEV100 for new ST22 dumps and alert me"
"Watch transport DEVK900001 until it's released"
```

Copilot creates the task definitions and saves them to `heartbeat.json` in your workspace root.

---

## Status Bar

When heartbeat is running, a heart ❤️ appears in the VS Code status bar.

| Status | Meaning |
|--------|---------|
| ❤️ (pulsing) | Active, waiting for next check |
| ❤️ beat... | Running a check now |
| ❤️ zzz | Paused (errors or outside active hours) |
| (hidden) | Stopped |

**Click the heart** to open `heartbeat.json` directly.

---

## Task Types

### Reminders (one-time)

Notifies you once at the scheduled time, then removes itself.

```
"Remind me in 2 hours to check the batch job"
"Remind me tomorrow at 9am about the deployment"
```

Uses `reminderOnly: true` and a `startAt` timestamp. The heartbeat agent ignores the task until `startAt` passes.

### Monitoring Tasks (recurring)

Checks a condition every interval and alerts only when something **new** is found.

```
"Monitor for new ST22 dumps in QA100"
"Alert me when transport K900123 is released"
```

The agent stores what it already reported in `lastNotifiedFindings` and only triggers a new alert for changes.

---

## Task Properties Reference

| Property | Description |
|----------|-------------|
| `id` | Unique identifier |
| `description` | What this task monitors or reminds |
| `connectionId` | SAP system ID (e.g. `"dev100"`) |
| `enabled` | Whether the task is active |
| `category` | `transport`, `dump`, `job`, `reminder`, `custom` |
| `priority` | `high`, `medium`, `low` |
| `sampleQuery` | SQL query for the agent to run |
| `checkInstructions` | Step-by-step instructions for the agent |
| `startAt` | ISO timestamp — don't check before this time |
| `reminderOnly` | Notify once and auto-remove |
| `removeWhenDone` | Auto-remove when the condition is met |
| `cooldownMinutes` | Don't re-notify within this period |
| `alertThreshold` | Only alert if count exceeds this value |

---

## Example Task Definitions

These are the JSON entries stored in `heartbeat.json`. You can let Copilot generate them, or write them manually.

### Monitor ST22 dumps

```json
{
  "id": "task-st22-dumps",
  "description": "Monitor for new ST22 runtime dumps",
  "connectionId": "your-system-id",
  "category": "dump",
  "priority": "high",
  "checkInstructions": [
    "Use abapfs_analyze_dumps tool with action 'list_dumps'",
    "Compare dump IDs against lastNotifiedFindings",
    "Only alert for genuinely new dumps",
    "Update lastNotifiedFindings with current dump IDs"
  ],
  "cooldownMinutes": 30
}
```

### Watch a transport until released

```json
{
  "id": "task-watch-transport",
  "description": "Watch transport DEVK900001 for release",
  "connectionId": "your-system-id",
  "category": "transport",
  "sampleQuery": "SELECT trkorr, trstatus FROM e070 WHERE trkorr = 'DEVK900001'",
  "checkInstructions": [
    "Execute the SQL query",
    "If trstatus = 'R', notify user and remove task",
    "If still 'D', update lastResult silently"
  ],
  "removeWhenDone": true
}
```

### Scheduled reminder

```json
{
  "id": "task-reminder-123",
  "description": "Review transport release process",
  "category": "reminder",
  "startAt": "2026-02-05T10:00:00.000Z",
  "reminderOnly": true
}
```

---

## Managing Heartbeat via Copilot

| What you want | Ask Copilot |
|---------------|-------------|
| Check status | `"What's the heartbeat status?"` |
| List tasks | `"Show me the heartbeat watchlist"` |
| Add a task | `"Monitor DEV for stuck jobs"` |
| Remove a task | `"Remove the transport monitoring task"` |
| Run check now | `"Trigger a heartbeat check now"` |
| Stop service | `"Stop the heartbeat service"` |

---

## Timezone Handling

When you say something like "remind me tomorrow at 10am", Copilot:

1. Queries the SAP system's timezone using `abapfs_get_sap_system_info`
2. Converts your local time to the correct UTC timestamp
3. Stores the result in `startAt` (e.g. `"2026-02-05T08:00:00.000Z"` for UTC+2)

This ensures reminders fire at the right time relative to your SAP system.

---

## Deduplication

The agent tracks what it has already alerted on to avoid repeated notifications:

- `cooldownMinutes` — minimum gap between re-alerts for the same task
- `lastNotifiedFindings` — IDs or summaries of what was already reported

**Example flow for dump monitoring:**

- Check 1: 5 dumps → Alert: "5 new dumps found"
- Check 2: Same 5 dumps → No alert (already reported)
- Check 3: 7 dumps → Alert: "2 new dumps found"

---

## Troubleshooting

**Service won't start**

- Confirm `abapfs.heartbeat.model` is set in workspace settings
- Confirm `abapfs.heartbeat.enabled` is `true`
- Check VS Code Output panel → "ABAP FS" for errors

**Tasks not being checked**

- Confirm `heartbeat.json` exists in the workspace root (created automatically when you add your first task)
- Confirm the task has `"enabled": true`
- Check whether `startAt` is in the future
- Check whether current time is within `activeHours`

**Too many alerts**

- Increase `cooldownMinutes` on the task
- Set `alertThreshold` to filter low-count issues
- Add more specific conditions in `checkInstructions`

**Model errors**

- Try `GPT-4o mini` — most reliable for background tasks
- Some models handle tool calls inconsistently in background mode

# Enhanced Hover Information

When you move your mouse cursor over ABAP code in the editor and pause, a popup appears with information about the symbol under the cursor. This is called a **hover**.

## How to trigger a hover

Move your mouse over any ABAP keyword, variable, system field, or object name and wait about 700ms (just under a second). The popup appears automatically — no click needed.

## What the hover shows

Depending on what you hover over, you may see:

| Symbol type | Information shown |
|---|---|
| System fields (`sy-subrc`, `sy-tabix`, etc.) | Plain-language explanation of the field's purpose |
| Built-in types | Type description and length |
| Variables and data objects | Type, length, and declaration context |
| Function modules | Parameter list (importing, exporting, exceptions) |
| Classes and methods | Signature and visibility |
| Other objects | Metadata from the SAP system |

## Configuration

The hover delay is configurable. If the popup appears too quickly or too slowly, search for `abapfs hover` in VS Code settings (`File → Preferences → Settings`) to adjust the delay.

# Enhanced Views & Panels

ABAP FS adds several views and panels to the VS Code interface. Here's a quick orientation to VS Code's layout:

- **Activity Bar** — the vertical strip of icons on the far left. Click an icon to open the corresponding view in the sidebar.
- **Explorer** — the file/folder tree, opened via the top Activity Bar icon. ABAP FS adds extra sections here.
- **Panel** — the area at the bottom of the editor (same area as the Terminal). ABAP FS adds a documentation panel here.

---

## Activity Bar Views

These appear as icons in the Activity Bar. Click them to open the view in the sidebar.

| View | Purpose |
|------|---------|
| **Object Search** | Search ABAP objects by name, type, or package with filters |
| **Transports** | Browse and manage transport requests |
| **Dumps** | View and analyze runtime errors (ST22) |
| **ATC Finds** | Review results from ABAP Test Cockpit code quality checks |
| **Traces** | Analyze performance traces |
| **S/4HANA Readiness** | Dashboard showing S/4HANA compatibility findings for your code |
| **abapGit** | Manage abapGit repositories linked to the system |
| **Feed Inbox** | Subscribe to and view ADT feed notifications |
| **RAP Generator** | Generate RAP (RESTful ABAP Programming) services from a database table, similar to Eclipse |
| **Object Property** | Shows properties, assigned transport, and revision history for the currently open ABAP object |

## Explorer Views

These appear as collapsible sections inside the Explorer sidebar (the file tree).

| View | Purpose |
|------|---------|
| **Favorites** | Pin frequently accessed objects for quick access |

## Panel Views

These appear in the bottom panel area, alongside the Terminal.

| View | Purpose |
|------|---------|
| **ATC Documentation** | Displays the detailed SAP documentation for the ATC finding selected in the ATC Finds view |

# Object Property View

The Object Property View shows metadata and history for whichever ABAP object is currently open in the editor — similar to the Properties view in ABAP Development Tools (Eclipse).

## Opening the View

Click the ABAP FS icon in the **Activity Bar** (left sidebar), then select the **Object Property** panel. The view updates automatically as you switch between ABAP files.

## What It Shows

| Section | Details |
|---|---|
| **Object metadata** | Type, package, responsible user, creation date, object URI |
| **Lock status** | Whether the object is locked and by whom |
| **Transport history** | All transport requests that contain this object |
| **Revision history** | Each saved version — author, date, and transport number |

## Comparing Revisions

1. In the **Revision history** section, tick the checkboxes next to any two versions.
2. A side-by-side diff opens in the editor, showing exactly what changed between them.

## Performance Note

Property data is cached after the first load. If you switch back to an object you already viewed, the extension reuses the cached data instead of querying SAP again.

# Custom Editors

ABAP FS provides custom visual editors for certain SAP object types. Instead of editing raw XML, you get a purpose-built UI tailored to that object.

Custom editors open automatically when you navigate to a supported object type. You can also open them manually via **Open With** (right-click the file in the Explorer).

## Supported Editors

### Message Class Editor (`*.msagn.xml`)

A table-based editor for SAP message classes (MSAG). Lets you add, edit, and delete messages without touching XML.

See [Message Class Editor](#message-class-editor) for full details.

### HTTP Service Editor (`*.http.xml`)

A form-based editor for configuring SAP HTTP services (SICF nodes).

## Common Actions

| Action | How |
|--------|-----|
| Save changes | `Ctrl+S` |
| Switch to raw XML | Right-click file → **Open With** → **Text Editor** |
| Revert unsaved changes | `File` → **Revert File** |

# Message Class Editor

Message classes (transaction SE91) open in a custom table editor instead of raw XML, making it easy to view and maintain messages directly in VS Code.

## Opening a Message Class

Search for your message class (e.g. `ZMY_MESSAGES`) using the ABAP FS file explorer — it opens automatically in the table editor. You can also open any `.msagn.xml` file directly.

## Working with Messages

| Action | How |
|--------|-----|
| **Add** | Click the ➕ button — the next available number is suggested automatically |
| **Edit** | Double-click the message text, or click ✏️ |
| **Delete** | Click 🗑️ next to the message |
| **Save** | **Ctrl+S** — all pending adds, edits, and deletes are sent to SAP together |

Validation runs as you type: message text is limited to **72 characters** and the number field is required.

## Notes

- Message numbers are zero-padded (`001`, `002`, …).
- Deleted messages are flagged and removed on save; skipped numbers are not reused when suggesting the next number.
- **Long text editing is not supported** — use SE91 for long texts.
- Only applies to message class objects (`MSAG/N` type).

# Embedded SAP GUI (WebView)

Run SAP GUI transactions directly inside VS Code — no need to switch between windows. The SAP WebGUI renders inside a **WebView**: an embedded browser tab hosted within VS Code itself.

## Opening the Embedded SAP GUI

Three ways to open it:

| Method | Action |
|--------|--------|
| Keyboard shortcut | **Ctrl+Shift+F7** (with an ABAP file open) |
| Editor toolbar | Click the **Embedded GUI** button in the editor toolbar |
| Command Palette | `ABAP FS: Open SAP GUI in embedded WebView` |

## Requirements

- WebGUI enabled on your SAP system
- The connection configured in your ABAP FS settings

## How It Works

By default, the extension opens SAP GUI in VS Code's **Integrated Browser** (Simple Browser) rather than a raw iframe WebView. The Integrated Browser does not wrap the page in an iframe, which avoids a common blank-page issue described below.

## Blank Page / Clickjacking Issues

If you see a **blank white page**, your SAP system has clickjacking frame protection enabled (`ClickjackingFramingProtection.js`). This is a SAP server-side security feature that blocks SAP WebGUI from loading inside an iframe — the extension cannot override it.

You may also see these browser console errors:

- `ClickjackingFramingProtection.js: Ignored call to 'alert()'. The document is sandboxed`
- `Potential permissions policy violation: fullscreen is not allowed in this document`

**Solution:** The setting `abapfs.sapGui.useIntegratedBrowser` is **enabled by default** and resolves this. If you previously disabled it, re-enable it:

```json
{
  "abapfs.sapGui.useIntegratedBrowser": true
}
```

To fall back to the raw embedded WebView (for example, if the Integrated Browser causes problems in your environment):

```json
{
  "abapfs.sapGui.useIntegratedBrowser": false
}
```

This setting applies to all entry points: the toolbar button, command palette, and Run Transaction command.

> **VS Code tip:** The VS Code setting `simpleBrowser.useIntegratedBrowser` (marked experimental) controls whether Simple Browser uses VS Code's built-in browser engine. Enabling it may improve compatibility on desktop. This is a VS Code setting, not an ABAP FS setting.

# Native Desktop SAP GUI

Open the currently active ABAP object directly in your locally installed SAP GUI application, giving you access to the full transaction UI without leaving your VS Code workflow.

## Requirements

- SAP GUI for Windows installed on your machine
- A configured ABAP FS connection to your SAP system

## How to Open

With an ABAP file open in the editor, use any of these methods:

| Method | Action |
|---|---|
| Keyboard shortcut | `Ctrl+Shift+F5` |
| Editor toolbar | Click the **Open in SAP GUI** icon |
| Command Palette | `Ctrl+Shift+P` → `ABAP FS: Open in native SAP GUI desktop application` |

## When to Use

Prefer native SAP GUI when you need:

- Transactions that are not available in the browser-based GUI
- Better performance for complex or data-heavy screens
- Full SAP GUI functionality (e.g., ALV grids, custom controls, scripting)

# Web Browser SAP GUI

Opens the currently active ABAP object in SAP GUI running inside your default web browser (SAP WebGUI). Useful when you need to interact with an object in its native SAP GUI interface without leaving your development workflow.

## Prerequisites

- SAP WebGUI must be enabled on the target SAP system (ask your Basis team if unsure).

## How to Open

With an ABAP file open in the editor, use any of the following:

| Method | Action |
|---|---|
| Keyboard shortcut | `Ctrl+Shift+F6` |
| Editor toolbar | Click the **Open in Browser GUI** icon |
| Command Palette | `Ctrl+Shift+P` → `ABAP FS: Open SAP GUI in external web browser` |

The object opens in your default browser. The URL can be copied and shared with other users who have access to the same system.

# Run SAP Transaction

Execute SAP transaction codes directly from VS Code without switching to the SAP GUI window.

## How to Use

1. Open the Command Palette (`Ctrl+Shift+P`)
2. Run **ABAP Copilot: Run SAP Transaction**
3. If multiple systems are connected, select the target system
4. Type a transaction code (e.g., `MM43`, `SE38`)
5. Press `Enter` — the transaction opens in your configured GUI

## GUI Configuration

Set your preferred GUI type per connection in settings (`sapGui.guiType`).

## Limitations

- **Native SAP GUI** — Windows only
- **Embedded WebView** — no SSO; requires manual login
- Some transactions may not work correctly in embedded mode

# Object Search

Search for ABAP objects by name — like the SE80 object search, but directly inside VS Code without opening SAP GUI.

## How to Search

1. Open the Command Palette (`Ctrl+Shift+P`)
2. Run **ABAP FS: Search for object**
3. Enter a name pattern using wildcards (e.g. `ZCL_*`, `*USER*`)
4. Select one or more object types to filter results
5. Press `Enter` — results open in a quick-pick list for instant navigation

> **Tip:** Save your preferred object types as defaults so you don't have to re-select them every time.

## Wildcard Patterns

| Pattern | Matches |
|---------|---------|
| `ZCL_*` | All custom classes starting with ZCL_ |
| `*USER*` | Anything containing USER |
| `BAPI_MATERIAL_*` | All BAPIs starting with BAPI_MATERIAL_ |

## Supported Object Types

| Type | Description |
|------|-------------|
| `CLAS` | Classes |
| `INTF` | Interfaces |
| `PROG` | Programs / Reports |
| `FUNC` | Function Modules |
| `FUGR` | Function Groups |
| `TABL` | Database Tables |
| `VIEW` | Views |
| `DTEL` | Data Elements |
| `DOMA` | Domains |
| `TTYP` | Table Types |
| `DDLS` | CDS Views |
| `ENQU` | Lock Objects |
| `MSAG` | Message Classes |
| `DEVC` | Packages |
| `TRAN` | Transactions |
| `ENHC` / `ENHS` | Enhancement Implementations / Spots |
| `BADI` | BAdI Definitions |
| + 30 more | — |

> **Note:** Object types not natively supported by the extension open automatically in SAP GUI.

# Create Objects

Create new ABAP development objects directly from VS Code without opening SAP GUI.

## How to Create an Object

**Option 1 — Command Palette:**

1. Press `Ctrl+Shift+P` to open the Command Palette.
2. Type and select **ABAP FS: Create object**.
3. Follow the wizard prompts (object type, name, description, package).

**Option 2 — Explorer context menu:**

1. Right-click a package or folder in the ABAP Explorer.
2. Select **Create object**.
3. Follow the wizard prompts.

**Option 3 — Via Copilot:**

Ask Copilot in natural language, for example:

> *"Create a new class ZCL_MY_CLASS with description 'My class'"*

Copilot fills in the object details automatically. You will still be prompted to select a transport request.

## Supported Object Types

| Object type | Type code |
|---|---|
| Report / Program | `PROG/P` |
| Class | `CLAS/OC` |
| Interface | `INTF/OI` |
| Function Group | `FUGR/F` |
| Data Element | `DTEL/DE` |
| Domain | `DOMA` |
| Database Table | `TABL/DT` |
| CDS View | `DDLS` |
| Message Class | `MSAG/N` |
| Package | `DEVC/K` |

Many additional types are supported. If the object type you need is not listed, try the wizard — it shows all types available in your connected system.

## Notes

- A **transport request** dialog always appears for objects that require transport. This step cannot be skipped.
- The new object opens in the editor automatically after creation.
- Objects must be **activated** before they can be used at runtime.

# Open Objects

Open any ABAP object from your connected SAP system directly in the VS Code editor for viewing and editing.

## How to Open an Object

**Option 1 — Search command (recommended)**

1. Press `Ctrl+Shift+P` to open the Command Palette.
2. Run **ABAP FS: Search for object**.
3. Type part of the object name and select it from the list.

**Option 2 — File Explorer**

- Expand your SAP system in the Explorer panel (`Ctrl+Shift+E`) and double-click any object.

**Option 3 — Ask Copilot**

- In the Copilot chat, type: *"Open ZCL_MY_CLASS"* — the object opens automatically.

## What You Get

Once open, the object behaves like any other file in VS Code:

- Syntax highlighting for ABAP
- Full editing with save and activation support
- Navigation via breadcrumbs and Go to Definition (`F12`)
- Visible in the Explorer and in **Open Editors**

# Object Activation

Activation compiles your ABAP code and makes it executable — the equivalent of pressing the **Activate** button (or `Ctrl+F3`) in SE80/SE24.

> Unlike SE80, the extension auto-saves the file before activating, so you don't need a separate save step.

## How to Activate

| Method | Action |
|--------|--------|
| Keyboard shortcut | **Alt+Shift+F3** |
| Editor toolbar | Click the activation button (lightning icon) |
| On save | Automatic, if **Auto-activate on save** is enabled in settings |

## Experimental Activation Verification

`abapfs.activation.experimentalVerification` is **off by default**. It is an **application-scoped**
setting: enable it in User Settings only if you want to try the additional single-object activation
checks. Workspace and Folder overrides are not supported.
This workaround is **experimental and brittle**, not a guarantee of atomic activation.

When enabled, ABAP FS compares saved editor text with SAP, checks whether the object remains
inactive after activation, and tries to recover class methods SAP saved without listing them
as inactive. Method comparisons reuse the repository formatter's ABAPLint token-aware whitespace
normalization: repeated horizontal whitespace outside literals is ignored; literal contents are
preserved. No method reordering or formatting writes are performed. Exact-save verification stays
stricter, ignoring only CRLF differences and trailing whitespace between tokens. If tokenization
cannot safely cover the source, comparison falls back to the original text (with CRLF normalized).
If a source read fails, activation stops rather than silently skipping the check.

Recovery temporarily adds a comment to the affected methods, saves the original source back,
and activates again. Both saves are read back from SAP, and the final active source is checked
against the pre-activation snapshot. Recovery stops if the source has changed in the meantime.
These saves use normal locking and transport selection and can prompt for a transport.
Interrupted or cancelled recovery can leave partial activation or a temporary comment in SAP;
review the inactive source before retrying. Concurrent edits are not transactionally protected.

This setting does not change **Load unactivated objects** or explicit batch activation, whose
existing inactive-list verification remains in place.

## Mass Activation

When you edit an object that has related inactive objects (e.g. a program with includes, or a class with methods), the extension detects them automatically and shows a selection dialog:

1. A list of all inactive related objects appears, all pre-selected.
2. Deselect any objects you do **not** want to activate.
3. Confirm — all selected objects are activated together.

This mirrors the mass activation dialog in SE80 that appears when dependent objects are out of sync.

# Favorites Management

Favorites let you bookmark frequently used ABAP objects for quick access across sessions.

## Adding a Favorite

1. In the Explorer sidebar, locate the ABAP object.
2. Right-click it and select **Add to Favorites**.

## Viewing and Opening Favorites

- Open the **Favorites** view in the Explorer sidebar.
- Click any entry to open the object in the editor.

## Removing a Favorite

- Right-click the entry in the **Favorites** view and select **Remove from Favorites**.

## Notes

- Favorites persist across VS Code sessions.
- The **Favorites** view is in the Explorer sidebar (same panel as the file tree).

# Show Table Contents

View the contents of any database table directly in VS Code — similar to **SE16 / SE16N** in SAP GUI.

## Opening Table Contents

1. Open a database table (e.g. from the object explorer or via `Ctrl+Shift+A` to search by name)
2. Click the **Show table contents** button in the editor toolbar, **or** right-click the table → **Show table contents**

## Working with the Data Grid

The results open in an interactive grid with the following capabilities:

| Feature | How to use |
|---|---|
| **Sort** | Click a column header |
| **Filter** | Use the filter row below the header |
| **Paginate** | Navigate pages using the controls at the bottom |
| **Export** | Use the export button to download results |

## Notes

- Only the first **1 000 rows** are fetched by default — add filters to narrow results for large tables.
- For more complex queries (JOINs, aggregations, custom WHERE clauses), use the [Data Query](#sql-query-execution) feature instead.

# Compare Objects Across Systems

Compare the same ABAP object side-by-side between two connected SAP systems — useful for verifying transports, investigating system-specific behaviour, or checking what's in production before a deployment.

## Prerequisites

- At least 2 SAP systems connected in VS Code
- The object must exist in both systems

## How to Compare

1. Open or locate the ABAP object in the Explorer or editor.
2. Trigger the command using one of:
   - **Explorer:** right-click the file → **Compare With another SAP System**
   - **Editor:** right-click inside the file → **Compare With another SAP System**
   - **Command Palette** (`Ctrl+Shift+P`): `ABAP FS: Compare With another SAP System`
3. Select the target system from the quick pick list (shows only connected systems).
4. VS Code opens a diff view titled `OBJECT_NAME: DEV100 ↔ QA100`.

## Notes

- The diff opens as a standard VS Code side-by-side comparison — all editor shortcuts (e.g. `F7`/`Shift+F7` to jump between changes) work as normal.
- Path differences between SAP versions are handled automatically (`Source Code Library` for newer systems, `Source Library` for older ones).
- If the object does not exist in the target system, an error is shown.

# Repository Comparison

Repository Comparison gives you a persistent, reviewable way to compare a scoped set of ABAP repository objects across two connected SAP systems.

Use it when you need more than a one-object diff: checking what exists in each system, comparing source for hundreds or thousands of objects, exporting the results, or preparing selected changes for careful manual application.

## What the workflow does

The workflow has three stages:

1. **Scope and discovery** — query both systems for matching TADIR objects and compare the saved inventories locally.
2. **Compare systems** — select objects present on both systems, download source snapshots, and compare them locally.
3. **Assisted apply** — prepare a safety-checked plan, then either stage one chosen resource
   manually or let Copilot save all changed text resources for one explicitly selected object with
   user-directed transport and persisted verification history.

Discovery, inventory comparison, source comparison, and plan preparation do not modify SAP objects.

!!! warning "Assisted apply is not deployment automation"
    Staging places reviewed source in an unsaved target editor. You still review, save, choose a transport when SAP asks, and activate through the normal ABAP FS flow.

## Prerequisites

- Two different SAP systems connected in the current VS Code window
- A customer object-name or package scope
- Access to query TADIR and read the selected repository objects on both systems

For example, a workflow could compare source `DEV100` with target `QAS100`, limited to package `ZDEMO*` and object types `CLAS`, `PROG`, and `DDLS`.

## Open the workflow

Open the Command Palette (`Ctrl+Shift+P`) and run:

**ABAP FS: Repository Comparison Workflow**

From the start page you can create, open, duplicate, archive, or permanently delete workflows. A workflow keeps its criteria, checkpoints, inventories, snapshots, comparisons, and plans on disk so you can close VS Code and continue later.

## Where to go next

- [Run a comparison](#run-a-repository-comparison) — create a workflow, choose a scope, select objects, and understand the results.
- [Use Repository Comparison with Copilot](#repository-comparison-with-copilot) — dedicated LM tools, efficient reads, examples, and safety boundaries.
- [Use assisted apply safely](#assisted-apply) — review, stage, save, and activate without bypassing safeguards.
- [Technical reference](#repository-comparison-technical-reference) — criteria, statuses, filtering, concurrency, persistence, exports, and AI tools.


# Run a Repository Comparison

This guide follows the three stages shown in the Repository Comparison Workflow webview.

You can run the same persistent workflow through Copilot. See [Repository Comparison with Copilot](#repository-comparison-with-copilot) for the dedicated LM tools, example prompts, and bounded result reads.

## 1. Create the workflow

1. Connect both SAP systems in VS Code.
2. Run **ABAP FS: Repository Comparison Workflow**.
3. Select the source and target connections.
4. Enter an optional description and choose **Create workflow**.

Source and target are fixed for the life of the workflow. Check the direction before running discovery, and check it again before assisted apply.

## 2. Define the discovery scope

Enter at least one object-name pattern or package pattern.

| Criterion | Behaviour |
|---|---|
| Object name pattern | One pattern with `*` for any characters and `?` for one character |
| Exclude object names | Comma-separated wildcard patterns |
| Package patterns | Comma-separated patterns such as `ZDEMO*` or `/EXAMPLE/*` |
| Object types | Leave empty for every supported type, or select only the types you need |
| Customer namespaces | Exact namespace values |
| Authors | Exact author values |
| Created from/to | Inclusive dates in `YYYYMMDD` format |
| Include subpackages | Resolves and includes child packages |
| Include deleted/generated/`$TMP` | Includes objects normally excluded from discovery |

When both an object-name pattern and package patterns are present, an object must match both.

Package patterns `*` and `/*` are rejected because they are unrestricted. Prefer the narrowest useful scope: broad discovery can query and later download a large part of a repository.

Choose **Save criteria** to persist the scope without running it, or **Run discovery** to save and start.

!!! warning "Saving criteria resets derived results"
    Saving criteria clears previous discovery output, inventory comparison, source selection, downloaded snapshots, source comparison, and assisted-apply results. Do not use it as a resume button.

## 3. Discover both systems

Discovery queries source and target independently and saves an inventory for each system. When both inventories finish, their existence comparison runs locally and automatically.

The inventory tables show:

- object name and type;
- package;
- classification (`custom`, `standard`, `partner`, `generated`, or `uncertain`);
- the reason for that classification.

You can filter and sort either table, then export it.

If you pause discovery, the current package checkpoint is saved. **Resume discovery** continues from that checkpoint. Running an already completed discovery again is a deliberate rerun and clears downstream results.

## 4. Review inventory presence

The comparison table reports each unique repository key as:

- **Present on both** — potentially available for source comparison;
- **Only on source** — no corresponding target object;
- **Only on target** — no corresponding source object;
- **Error** — inspect the row before continuing.

A repository key includes program ID, object type, and object name. Objects with the same name but different types remain separate rows.

`DEVC` package containers remain visible in the inventory but cannot be selected for source comparison. Downloading a package container could recursively repeat work already represented by its individual objects.

## 5. Select source-comparable objects

By default, all comparable objects are selected.

Use the controls above the table to change that:

- **Select all comparable objects** selects or clears the full comparable set.
- **Select filtered** adds every comparable row matching the current table filters.
- **Clear filtered** removes matching rows while preserving selections outside the filter.
- The checkbox in each row selects one object.

Table filters use prefix matching by default. Add a trailing space for an exact match, or use `*` and `?` wildcards.

For example:

- `CL` matches types beginning with `CL`;
- `CLAS ` matches only `CLAS`;
- `ZCL_*` matches class names beginning with `ZCL_`.

For a large explicit selection, export the inventory comparison. Its first column is
**Selected**. Mark wanted rows with `X`, `TRUE`, `1`, or `YES`, then choose **Import selection**.
The import replaces the current checks. Unknown keys and objects that are not present on both
systems, including excluded package containers, are reported and ignored.

Selection controls are locked while source download or comparison is running. After pausing, you
can change or import a selection and choose **Apply changed selection and resume**. Snapshots for
deselected objects are deleted, snapshots for retained objects are verified and reused, and newly
selected or incomplete objects are downloaded.

## 6. Configure verification and downloads

The comparison stage has three independent concurrency controls:

- **Parallel downloads from source** — 1 to 10 SAP object downloads.
- **Parallel downloads from target** — 1 to 10 SAP object downloads.
- **Parallel local snapshot verification** — 1 to 128 local verification tasks; default 32.

The first two values affect SAP and network load. Local verification reads only the workflow folder and does not send SAP requests.

On resume, both sides are verified before missing snapshots are downloaded. The progress label changes from **Verifying current state before resuming…** to **Downloading source and target snapshots…** at the real phase boundary.

Choose **Compare selected source code** to save the selection, download both sides, and run the local comparison.

## 7. Read source-comparison results

| Status | Meaning |
|---|---|
| `identical` | Source and target snapshot hashes match |
| `different` | At least one resource file differs |
| `partial` | One or both snapshots were incomplete |
| `source-missing` / `target-missing` | An expected snapshot manifest is absent |
| `error` | The comparison could not be completed |

Each downloaded object keeps an exact raw snapshot and a comparison-only snapshot formatted with
one fixed ABAPLint configuration. The table shows source/target line totals, changed-file counts,
and added, removed, and changed lines for both representations.

Use **Raw diff** to review the exact downloaded SAP source or **Formatted diff** to suppress case
and layout differences. If an object contains several changed text resources, you are prompted to
choose one. Formatting failures leave the raw snapshot available and disable the formatted diff.

## 8. Pause, resume, and rerun

- Pausing freezes the elapsed timer and preserves completed snapshots.
- Closing the Repository Comparison Workflow panel intentionally pauses an active workflow. This
  provides a safety stop for both manually started and Copilot-started work.
- Resuming rechecks saved snapshots locally, then downloads only missing or invalid ones.
- Changing only the three concurrency values does not invalidate discovery or snapshots.
- Supplying a new source selection clears earlier snapshots and downstream results.
- Saving discovery criteria clears the entire derived workflow.

If Copilot started the operation, closing the panel is reported to Copilot as a user stop. Copilot
must inform you that the workflow paused and must not resume it without a new request.

If some selected snapshots cannot be downloaded, successful comparisons remain available and the
workflow is marked **partial**. You can prepare assisted apply for the successful comparison rows;
partial rows are blocked individually. Choose **Retry incomplete objects** to retry them while
reusing verified snapshots.

If a step fails, read its displayed error before resetting anything. Retrying without changing criteria or selection preserves reusable artifacts.

When the source comparison is complete or has reviewable partial results:

- continue with [Assisted apply](#assisted-apply) only if you intend to review possible source-to-target changes;
- see [Repository Comparison with Copilot](#repository-comparison-with-copilot) to inspect results or operate later stages through LM tools;
- use the [Technical reference](#repository-comparison-technical-reference) for persistence, invalidation, statuses, and limits.


# Repository Comparison with Copilot

Copilot can create, inspect, configure, and run repository comparison workflows through dedicated ABAP FS language model tools.

You can ask naturally:

- "Create a repository comparison from DEV100 to QAS100."
- "Limit the workflow to package ZDEMO* and classes."
- "Run discovery and compare the inventories."
- "Show me only objects that exist on the source."
- "Compare the selected objects with source download concurrency 4."
- "Prepare an assisted-apply plan and explain what is blocked."

Workflow-changing tools open or focus the Repository Comparison Workflow webview so you can watch progress and review results. Read-only tools do not open it.

## Available tools

| Tool | Purpose |
|---|---|
| `abapfs_list_repository_workflows` | List workflow IDs, systems, current step, status, and last error |
| `abapfs_get_repository_workflow` | Read selected state, criteria, summaries, or one filtered artifact page |
| `abapfs_create_repository_workflow` | Create a persistent workflow for two connected systems |
| `abapfs_update_repository_workflow_criteria` | Change discovery scope and invalidate existing derived results |
| `abapfs_run_repository_workflow_step` | Run discovery, retry local inventory comparison, or run combined source comparison |
| `abapfs_open_repository_workflow` | Open or focus a workflow without changing it |
| `abapfs_prepare_repository_assisted_apply` | Prepare a non-mutating assisted-apply review plan |

## Create and configure

Creation requires two different connected system IDs:

```text
Create a repository comparison from DEV100 to QAS100 named "Demo comparison".
```

Creating the workflow also creates default criteria, but it does not run discovery.

Ask Copilot to update criteria before discovery:

```text
Set package scope to ZDEMO*, include subpackages, and select CLAS and PROG only.
```

Supported criteria include:

- include and exclude object-name patterns;
- package patterns and subpackage expansion;
- object types, namespaces, and authors;
- creation-date range;
- deleted, generated, and `$TMP` inclusion;
- source, target, and local verification concurrency.

Updating criteria clears discovery and every downstream artifact. Copilot asks for confirmation before applying the change.

## Run workflow stages

The run tool accepts three user-facing operations.

### `discovery`

Queries both SAP systems, persists their inventories, and automatically compares inventory presence locally.

```text
Run discovery for the demo comparison.
```

It does not automatically continue into source download or assisted apply unless you explicitly request those stages too.

### `existenceComparison`

Retries or rebuilds only the local inventory comparison from persisted discovery inventories. It does not query SAP again.

```text
Retry the inventory comparison without rerunning discovery.
```

### `sourceComparison`

Performs source selection, verifies reusable snapshots, downloads missing source and target snapshots, then compares them locally.

Omit object keys to select all comparable objects or resume the saved selection:

```text
Resume source comparison using the existing selection.
```

Supply exact keys to replace the selection:

```text
Compare only R3TR:CLAS:ZCL_EXAMPLE.
```

Object keys must come from the existence-comparison artifact. Source-only, target-only, empty, and excluded `DEVC` selections are rejected.

Optional concurrency values:

- `sourceConcurrency`: 1-10 SAP downloads from source;
- `targetConcurrency`: 1-10 SAP downloads from target;
- `verificationConcurrency`: 1-128 local verification tasks.

## Read workflow data efficiently

`abapfs_get_repository_workflow` supports five response sections:

- `state` — complete workflow state or one requested step;
- `criteria` — persisted scope and concurrency;
- `summaries` — compact counts for completed stages;
- `artifact` — one bounded result page;
- `diff` — a bounded raw or ABAPLint-formatted diff for one repository key.

If no section is requested, the tool returns state only. Ask for the smallest useful response:

```text
Show only the source-comparison summary.
```

```text
Read the sourceDownload step status and last error.
```

Available artifacts:

- `sourceDiscovery`
- `targetDiscovery`
- `existenceComparison`
- `sourceComparison`
- `assistedApplyPlan`

Artifact reads accept `offset` and `limit`, with a maximum page size of 200. They can be filtered by status, object name, object type, and package. Object-name filtering supports `*` and `?`.

Diff reads require `objectKey`. Set `representation` to `raw` or `formatted`, optionally select one
changed `filePath`, and bound the response with `maxFiles` and `maxChars`. Formatted is the default.

Examples:

```text
Show the first 50 source-only classes from the existence comparison.
```

```text
Show source differences for objects matching ZCL_EXAMPLE*.
```

```text
Read the formatted diff for R3TR:CLAS:ZCL_EXAMPLE, limited to three files.
```

## Assisted apply

Ask Copilot to prepare a plan only after source comparison:

```text
Prepare an assisted-apply plan for the demo comparison using formatted differences.
```

The tool accepts `comparisonBasis: raw | formatted`; formatted is the default. The basis determines
which objects and resource paths are relevant, while staging and stale checks always use raw
snapshots. The tool returns ready and blocked counts and opens the webview for review. It does not
stage or change SAP code.

Only you can:

- click **Stage in target editor**;
- review the dirty target editor;
- save and choose a transport;
- activate the object and related components.

See [Assisted Apply](#assisted-apply) for all safeguards and stale-plan checks.

## Pausing and resuming with Copilot

When you ask Copilot to continue an existing workflow, it reuses persisted work:

- discovery continues without re-saving criteria;
- a failed inventory comparison can be retried without querying SAP again;
- source comparison resumes with the saved selection and reusable snapshots;
- completed stages can be inspected without rerunning them.

If you click **Pause** or close the workflow panel while a Copilot-run operation is active, its
result records `outcome: paused-by-user`, `pausedByUser: true`, a `pauseReason`, and the exact
current step state. Closing the panel is an intentional safety stop. Copilot must report that you
stopped the operation and must not restart it without a new request.

If downloads or comparisons finish with incomplete objects, the tool returns `outcome: partial`
and must not report clean completion or retry automatically. Ask Copilot to explain the failures,
then explicitly request a retry when appropriate; verified successful snapshots are reused.

If a step fails, ask Copilot to read that step's state and report `lastError` before resetting anything.

## Safety boundaries

Repository Comparison tools keep these actions outside Copilot's control:

- creating a missing target object from a source-only result;
- clicking **Stage in target editor**;
- saving staged content or choosing a transport;
- activating the object or related components.

Criteria changes and expensive stages require explicit confirmation. Discovery, comparison, and plan preparation do not change SAP objects.


# Assisted Apply

Assisted apply has two modes. Manual mode places one explicitly chosen source resource in a dirty
target editor and never saves it. Copilot-assisted mode can save every applicable changed text
resource for one user-selected table object with an explicitly user-directed transport. It verifies
inactive SAP source and records the complete attempt. Activation remains separate.

## Prepare the plan

After source comparison completes, choose whether relevance should use **Formatted differences**
(the default) or **Raw differences**, then choose **Prepare assisted apply**.

Plan preparation reads the persisted comparison and snapshot manifests. It does not contact SAP to change anything.

Each item receives one of these outcomes:

- **Ready** — source differs under the selected basis and all plan checks passed.
- **No action** — source and target are equal under the selected basis.
- **Blocked** — one or more safety checks failed.

An item is blocked when, for example:

- either snapshot is incomplete;
- source and target have different resource-file layouts;
- the object is generated or classified as standard;
- source and target object types do not match;
- formatted comparison was selected but is unavailable;
- the raw snapshot status is incomplete or failed.

The basis determines relevance only. Staging and stale checks always use the exact raw snapshots.

Source-only objects are not supported by this workflow. Assisted apply does not create missing target objects.

## Required editor settings

Staging is blocked unless:

- ABAP-effective `files.autoSave` is `off`;
- `chat.saveBeforeSend` is `false`.

The webview explains which setting is unsafe and provides a link to open it. These checks prevent an editor operation or chat message from silently saving staged ABAP content.

## Manual review of one item

For a ready item:

1. **Live source** — open the current source-system resource.
2. **Live target** — open the current target-system resource.
3. **Raw diff** or **Formatted diff** — compare the persisted local snapshots.
4. **Stage in target editor** — replace the target editor's in-memory text with the reviewed source snapshot.
5. Review the dirty editor.
6. Save manually and choose or confirm the appropriate transport.
7. Activate the object and any related components through the normal ABAP FS activation flow.

If several text resources changed, the workflow asks which one to review or stage. Repeat the process for every related component that must be changed together.

!!! danger "Staged does not mean saved"
    After staging, the target editor is dirty. SAP is not changed until you save through the normal editor flow.

## Stale-plan protection

Immediately before staging, the workflow verifies:

1. the saved source snapshot still matches the plan;
2. a freshly downloaded target snapshot still matches the target reviewed by the plan;
3. the target editor has no existing unsaved changes;
4. the editor safety settings are still valid.

If source or target changed, the old plan is rejected. Rerun source comparison, prepare a new plan, and review the new diff instead of forcing stale content through.

## What remains manual

The workflow deliberately leaves these decisions to you:

- whether to stage each item;
- whether the complete object is safe to save;
- which transport to use;
- when and how related objects should be activated;
- how to resolve syntax, dependency, or activation errors.

In manual mode, Copilot cannot click **Stage**, save the target editor, choose a transport, or
claim that synchronization succeeded.

## Copilot-assisted execution

The user explicitly enables Copilot-assisted mode, saves the exact eligible object selection, and
retains ownership of the transport decision. For one selected object, Copilot:

1. reviews a bounded diff and records `as-is`, `skip`, or `needs-human` with a reason;
2. checks current target transport status and obtains the user's exact transport direction;
3. invokes the singular repository apply tool;
4. receives one persisted attempt ID and per-resource save/verification results;
5. separately activates the exact related URL set;
6. records activation success or failure against that attempt.

The apply tool processes every applicable changed text resource belonging to that table row. A
new request created for the first resource is reused as the existing request for later resources.
It stops on the first unknown or failed resource and reports the object as partial when earlier
resources succeeded.

Each row shows attempt count, latest stage/status, actual apply transport, time, and error. Use
**History** to inspect every persisted lifecycle event, including hashes, intent IDs, resource
paths, transport details, verification, activation URLs, timestamps, and failures. Successful
activation recording marks the object done; failures leave it pending.


# Repository Comparison Technical Reference

## Persistence and lifecycle

Workflows are stored outside the current workspace by default:

```text
~/.abapfs/repository-workflows/
```

Set `abapfs.repositoryWorkflows.root` to use another folder. ABAP FS never automatically archives or deletes workflows.

Each workflow has an isolated folder containing:

```text
workflow.json
criteria.json
events.jsonl
logs/
discovery/
comparison/
sources/
assisted-apply/
history/
exports/
```

`history/assisted-apply-execution.jsonl` records every SAP write, verification, and activation
attempt. Re-running discovery, comparison, or the assisted-apply plan clears the other derived
folders but keeps this history; only deleting the workflow removes it.

The folder contains repository metadata and downloaded source snapshots. Treat it as sensitive development data, secure it appropriately, and do not commit it to source control.

Workflow actions:

- **Duplicate** creates a new workflow with the same systems and criteria, but no discovery or comparison artifacts.
- **Archive** moves the complete workflow folder under the configured root's `archive` folder.
- **Delete** permanently removes the workflow and all local artifacts.

Archive, delete, and other workflow steps are rejected while a workflow is running, still
stopping, or has a Copilot-assisted apply in progress. Concurrent applies for different objects
share one run lock, which is released when the last one finishes. Closing the
workflow panel requests a safe pause; the operation owns its lock until in-flight work reaches a
cancellation checkpoint and persisted state is consistent.

If VS Code closes while a workflow is running, it is marked `interrupted` when the extension starts again. Persisted checkpoints and complete snapshots remain available for resume.

## Settings

| Setting | Default | Purpose |
|---|---:|---|
| `abapfs.repositoryWorkflows.root` | Empty | Storage folder; empty uses `~/.abapfs/repository-workflows` |
| `abapfs.repositoryWorkflows.defaultConcurrency` | `5` | Global default used to initialize both side values for new workflows, from 1 to 10 |

The webview stores per-workflow source download, target download, and local verification concurrency in `criteria.json`.

## Criteria rules

- At least one object-name pattern or package pattern is required.
- Only one include object-name pattern is supported.
- Package patterns `*` and `/*` are rejected.
- `*` matches any characters; `?` matches one character.
- Name and package criteria are combined with AND.
- Exclude-name patterns are applied after inclusion.
- Object type, namespace, and author values are exact, case-insensitive matches.
- Creation dates are inclusive `YYYYMMDD` values.
- Deleted, generated, and `$TMP` objects are excluded unless explicitly included.

With **Include subpackages** off, package patterns are sent directly in a scoped TADIR query. With it on, the package hierarchy is read first and package queries are split into batches that fit the ADT SQL-length limit.

Supported types include programs and includes, classes, interfaces, function groups, Dictionary and CDS objects, RAP behavior and service objects, message classes, transactions, enhancements and BAdIs, transformations, number ranges, authorization objects, package interfaces, ICF services, Web Dynpro components, proxies, and job definitions.

## Inventory comparison

Discovery creates one inventory per side. Existence comparison builds the sorted union of their repository keys:

```text
PGMID:OBJECT_TYPE:OBJECT_NAME
```

It assigns `both`, `source-only`, `target-only`, or `error`.

The comparison is local and normally fast. It runs automatically after successful discovery. Running it explicitly is useful only to retry or rebuild the local phase from saved inventories.

## Selection and filters

Only `both` rows can be source-compared. `DEVC` package containers are additionally excluded because snapshotting a container can recursively duplicate work represented by individual objects.

Header filters support:

- prefix matching by default;
- exact matching when the filter ends with a space;
- `*` and `?` wildcards.

**Select filtered** and **Clear filtered** operate on all rows matching the active filters, not only the rows currently visible in the virtual table.

## Snapshot verification and download

Each selected object gets a source and target snapshot with:

- repository metadata;
- file paths and byte counts;
- raw and normalized SHA-256 hashes;
- completion status and download failures.

Resume has two separate phases:

1. verify all saved source and target snapshots against their manifests;
2. download snapshots that are missing, partial, failed, or locally changed.

Verification concurrency is local-only, defaults to 32, and can be set from 1 to 128. Source and target download concurrency are separate values from 1 to 10 and control SAP/network load.

Progress is persisted at most every 500 milliseconds, with forced updates at pause, phase changes, and completion.

An attempted object download may end as `partial` or `failed`. The aggregate workflow remains
`partial`, successful comparison rows stay available, and assisted apply can classify them while
blocking incomplete rows individually. **Retry incomplete objects** retries incomplete snapshots
after verifying reusable complete snapshots.

## Source comparison

Snapshot comparison checks:

- raw aggregate hashes;
- ABAPLint-formatted aggregate hashes;
- raw and formatted added, removed, and changed resource paths;
- raw and formatted source/target line totals, additions, removals, and replacements.

Raw files are the exact downloaded snapshots and remain authoritative for assisted apply. Formatted
files are local sidecars produced with one fixed ABAPLint configuration. They normalize ABAP case
and layout for comparison without replacing the raw source. Non-ABAP resources are copied
unchanged. A formatting failure is reported separately and does not remove the raw comparison.

Line counts are textual and should not be treated as proof of semantic ABAP changes.

## Invalidation rules

| Action | Invalidated data |
|---|---|
| Save criteria | Discovery and every downstream artifact |
| Rerun completed discovery | Inventory comparison, selection, snapshots, source comparison, assisted-apply plan |
| Explicitly rebuild inventory comparison | Selection, snapshots, source comparison, assisted-apply plan |
| Save a new source selection | Deselected snapshots, source comparison, assisted-apply plan; retained snapshots remain reusable |
| Change concurrency only | Nothing; values are saved for the next start or resume |
| Refresh assisted-apply plan | The previous plan only |

## Exports

The webview exports these outputs:

- source inventory;
- target inventory;
- inventory comparison;
- source comparison.

The inventory-comparison export places **Selected** first and marks the webview's current
source-comparison selection with `X`. Users can edit that column and import the XLSX or CSV to
replace the checks in the webview. Import validates every marked repository key against the
current comparison and ignores rows that are not source-comparable.

XLSX is used while the result fits Excel's row limit. Larger results are offered as CSV. Exported inventories and comparisons may contain object names, packages, authors, system metadata, and source hashes; handle them as sensitive system information.

## Copilot tools

Repository workflows are also available to Copilot:

See [Repository Comparison with Copilot](#repository-comparison-with-copilot) for prompts, stage semantics, bounded artifact reads, and safety guidance.

| Tool | Purpose |
|---|---|
| `abapfs_list_repository_workflows` | List workflow IDs and compact status |
| `abapfs_get_repository_workflow` | Read state, criteria, summaries, one paged artifact, or one bounded raw/formatted object diff |
| `abapfs_create_repository_workflow` | Create a workflow for two connected systems |
| `abapfs_update_repository_workflow_criteria` | Update scope and invalidate derived results |
| `abapfs_run_repository_workflow_step` | Run discovery, retry inventory comparison, or run combined source comparison |
| `abapfs_open_repository_workflow` | Open or focus the webview |
| `abapfs_prepare_repository_assisted_apply` | Prepare a non-mutating assisted-apply plan |

Artifact reads are limited to 200 rows per request and can be filtered by status, object name,
object type, and package. Object-name filtering supports `*` and `?`. Per-object diff reads are
bounded to at most 10 files and 100,000 patch characters.

Workflow-changing tools open or focus the webview so progress and results remain visible. Read-only inspection tools do not.

## Limits and safety boundaries

- Source-only objects cannot be created on the target.
- Packages cannot be selected for source comparison.
- Assisted apply cannot add or remove resource files.
- Generated and standard objects are blocked from assisted apply.
- Staging supports reviewed text resources only.
- There is no bulk stage, automatic save, automatic transport choice, or automatic activation.


# Repository Usage Analysis

Repository Usage Analysis helps you review which ABAP repository objects have evidence of use and which still need investigation. It combines an object inventory, workload and job evidence, and relationships between objects in one saved analysis.

Use it to prepare a custom-code review, focus an application cleanup discussion, assess the coverage of available usage extracts, or produce a review list for application owners.

It is a read-only analysis. It does not change, activate, transport, or delete SAP objects.

## What the results mean

| Status | Meaning |
|---|---|
| **Used** | The analysis found direct usage evidence, an included released/scheduled job, a relationship from another Used object, or a manual Used decision. Read the Reasons column to distinguish them. |
| **Unclear** | The available evidence has not established usage, or a manual decision explicitly sets the object Unclear. The object might be unused, outside the period covered by your extracts, dynamically called, ambiguous, or affected by an incomplete lookup. |

!!! warning "Unclear is not approval to delete"
    Missing usage evidence does not prove that an object is unused. Review data retention, infrequent business processes, unresolved issues, dynamic calls, and application-owner knowledge before making a retirement decision.

## How it works

The panel has four stages:

1. **Discovery** lists the objects in your package scope, including individual function modules when their ownership data is available.
2. **ST03N** matches manually uploaded transaction/report and RFC server names to the repository.
3. **Jobs** adds programs found in job history and, optionally, released or scheduled jobs.
4. **Dependencies** follows relationships from Used objects to identify more objects needed by them.

Discovery comes first. ST03N and Jobs can run in either order; you can use either or both. Dependencies can start from a usable usage match in a completed or partial ST03N/Jobs stage, or from manually marked Used objects. After manual changes, recalculation is also available when all starting points have been cleared.

Export the inventory, edit its **Selected** column, and choose **Upload usage changes** to record application-owner decisions. Manual Used/Unclear decisions persist and take precedence over collected evidence and dependency propagation. See [Review and export results](#review-and-export-repository-usage-results) for the upload rules.

The analysis keeps separate reasons from the different evidence sources. A repository key includes the program ID, object type, and object name, so objects sharing a name remain separate inventory rows.

## Open the feature

Open the Command Palette (`Ctrl+Shift+P`) and run:

**ABAP FS: Repository Usage Analysis**

Choose **Create analysis**, enter a name, and start with Discovery. Use the saved-analysis list or selector to return to an existing review. Each stage has a **Guide** button with its data preparation and control instructions.

No AI setup is required to run the analysis.

## Choose the right systems

You do not have to connect production itself. You can upload production exports and use a matching production copy for repository matching and dependency checks.

| System | Purpose |
|---|---|
| **Repository system** | Connected Discovery and lookup of transaction/program and function-module ownership information. It must be connected when processing ST03N or Jobs, even when those inputs are uploaded. |
| **Job system** | Supplies job history when Jobs uses **Connected system**. Its job history must represent the workload you are reviewing. |
| **Dependency system** | Supplies code relationships and where-used results. Its objects and code should match the landscape under review. |

A QA system with matching code can be useful for dependency checks, but its own job history is not production usage history. Check both code alignment and evidence provenance before interpreting results.

## Saved analyses and data handling

Analyses and uploaded files are stored locally under `.abapfs/repository-usage` in your home directory. Systems, scope, progress, evidence, manual usage decisions, cached checks, and table choices are saved so you can continue later.

Exports are separate review files. Deleting a saved analysis removes its local data, not SAP objects or exports you saved elsewhere. Treat uploads, saved analyses, and exports as SAP business/development data and apply your organization's access and retention rules.

## Where to go next

- [Run an analysis](#run-a-repository-usage-analysis): choose a scope, process evidence, and continue an existing review.
- [Prepare input data](#prepare-repository-usage-input-data): file requirements, ST03N profiles, and job extracts.
- [Run dependency checks](#run-repository-usage-dependency-checks): passes, cache choices, selective retry, and progress.
- [Review and export results](#review-and-export-repository-usage-results): inventory filters, Issues, dates, and follow-up investigation.

# Run a Repository Usage Analysis

This workflow follows the four stages in **ABAP FS: Repository Usage Analysis**. Open a stage's **Guide** for detailed extraction instructions while you work.

## 1. Create or open an analysis

Run the command from the Command Palette and choose **Create analysis**, or open a saved analysis. Give each review a name that identifies its scope or review period.

You can keep separate analyses for different application scopes or review exercises. Choose the correct saved analysis before changing inputs or exporting results.

## 2. Discover the inventory

Choose one Discovery source:

- **Connected system**: select **Repository system**, enter package patterns such as `ZSALES, ZFINANCE*`, and decide whether to **Include subpackages**.
- **Uploaded files**: add a TADIR extract for your scope and, where needed, an ENLFDIR extract for individual function modules.

Click **Discover / Resume**. Objects appear as Discovery progresses and initially remain Unclear. Listing an object does not itself establish that it is used.

Use a specific package scope. Do not enter unrestricted `*` or `/*` patterns. For uploaded discovery, filter the TADIR extract before uploading; its contents define the scope.

Individual FMs inherit the package of their discovered function group. If their ownership extract is missing, the group can still appear without its individual FM rows.

See [Prepare input data](#prepare-repository-usage-input-data) for the upload fields and file rules.

## 3. Add usage evidence

Use ST03N, Jobs, or both. You can process them independently after Discovery.

### ST03N

1. Export the relevant profiles manually from the system whose workload you are reviewing.
2. Prepare one-column files using the **Download template** buttons.
3. Optionally enter a **Period label** before adding the files.
4. Upload each file under its matching profile and choose **Process / Resume ST03N**.

ST03N is always an upload stage. Connecting the workload system does not make this stage collect its profiles automatically.

### Jobs

Choose **Uploaded extracts** to provide TBTCO headers and TBTCP steps, or **Connected system** to select a job system and actual-start-date range.

Select **Consider released jobs** and/or **Consider scheduled jobs** when you want to include planned jobs as evidence. These choices are useful when short history retention would otherwise hide an infrequently run program. They do not prove execution.

Choose **Process / Resume Jobs**. Both evidence stages need a connected Repository system for matching, regardless of how their input data was obtained.

### Manual review decisions

After Discovery, you can also export the inventory, edit **Selected** (`X` for Used or `clear` for Unclear), and choose **Upload usage changes**. Blank and informational cells leave decisions unchanged. These locally saved decisions take precedence over collected evidence. Manual Used objects can supply dependency starting points without ST03N or Jobs. See [Review and export results](#review-and-export-repository-usage-results) for validation, precedence, and reversal rules.

## 4. Follow dependencies

Choose **Dependency system**, leave the default concurrency unless you need to adjust SAP load, and select **Analyse / Resume**.

For a first run or after adding more usage evidence, leave both cache checkboxes clear. Successful cached checks are reused, failed checks can be retried, and newly needed relationships are read.

Use [Run dependency checks](#run-repository-usage-dependency-checks) to choose between normal processing, selective retry, and a full cache refresh.

## 5. Review the results and issues

Use the **Inventory** tab to inspect Used/Unclear status and reasons. Use the **Issues** tab for unresolved input matches and failed collection checks. Each tab has independent filters and XLSX/CSV export controls.

A partial stage can still contain useful completed results. Review its issues rather than assuming every input file or object failed. Resolve the cause and rerun the appropriate stage before drawing conclusions about remaining Unclear objects.

You can send an XLSX/CSV export to application owners, then upload their Selected-column decisions back into the same analysis. Rerun Dependencies after actual changes; old calculation progress is invalidated, but observations and relationship caches are kept.

See [Review and export results](#review-and-export-repository-usage-results) for dates, filtering examples, spreadsheet review rules, and suggested review steps.

## Pause and continue

Choose **Pause**, or close the panel, to stop an active operation. An in-flight SAP request may need to finish before the pause completes.

Open the saved analysis and use that stage's **Resume** action. Completed work is retained. An interrupted or partially completed review can still be inspected and exported, but its gaps matter when interpreting the results.

## Add more evidence later

1. Reset only the evidence stage whose processed file list needs to change: ST03N or Jobs.
2. Keep the existing files you still want, remove unwanted files, and add the new extracts.
3. Reprocess that stage. Its own previous evidence is replaced; the other evidence stage is kept.
4. Run Dependencies normally, with both cache checkboxes clear, to reassess all current evidence and obtain newly needed relationships.

ST03N/Jobs resets preserve dependency caches and relationships. You do not need a full dependency refresh merely because you have more usage evidence from the same code landscape.

Removing a processed input file resets the evidence for its entire stage, not only that file's contribution. Reprocess the retained files afterward.

## Know what Reset clears

| Action | Cleared | Kept |
|---|---|---|
| **Reset Discovery** | Inventory, usage evidence, manual decisions, dependency relationships, checks, and progress | Uploaded files, ready to process again |
| **Reset ST03N** | ST03N evidence and dependency-pass progress | Inventory, job evidence, manual decisions, uploaded files, dependency caches and relationships |
| **Reset Jobs** | Job evidence and dependency-pass progress | Inventory, ST03N evidence, manual decisions, uploaded files, dependency caches and relationships |
| **Reset Dependencies** | Dependency lookups, their relationships, and pass progress | Inventory, manual decisions, ST03N/job evidence and their ownership/matching information |

Reset Discovery before changing its repository system, package scope, or source after an inventory has been established. Reset Jobs before changing its completed source between uploads and a connected system.

Changing a released/scheduled-job checkbox after processing asks for confirmation and resets job evidence and progress. Reprocess Jobs with the new selection, then run Dependencies again as needed.

Changing **Dependency system** clears that system's previous dependency cache after confirmation. Use a fresh cache when code or the system copy has changed.

# Prepare Repository Usage Input Data

The analysis is only as complete as its inventory, matching system, and usage evidence. Choose exports from the right system and retain enough periods to cover the business processes you want to review.

The **Guide** button in each stage provides the extraction steps next to the upload controls.

## General file rules

- Use the matching **Download template** and save as XLSX or CSV.
- Keep the header in the first populated row. Do not add a report title above it.
- An XLSX file must contain exactly one populated worksheet; other sheets must be empty.
- Use plain cell values, not formulas or rich-text cells. Do not leave blank or duplicate column headings.
- Heading matching ignores capitalization, spaces, and underscores. Column order does not matter for multi-column templates.
- You can add several files for the same category, such as one file for each month.

For ST03N, the one-column rule is stricter: extra columns are rejected. Downloaded SAP spreadsheets often contain descriptions and totals that must be removed before upload.

## Discovery extracts

For **Uploaded files** in Discovery, prepare these exports from one consistent repository system:

| Upload | Fields | Purpose |
|---|---|---|
| **TADIR objects** | `PGMID`, `OBJECT`, `OBJ_NAME`, `DEVCLASS` | Defines the object inventory and package scope |
| **ENLFDIR function modules** | `AREA`, `FUNCNAME` | Adds individual FMs belonging to discovered function groups |

Filter TADIR to your intended scope before exporting. Package patterns in the connected-source controls do not filter an uploaded object list.

ENLFDIR is optional, but omitting it leaves the function groups without their individual FM rows. The analysis matches `AREA` to the function-group name and assigns the group's package to each FM.

Uploaded Discovery does not require a live connection. Processing ST03N or Jobs afterward still requires a connected **Repository system** containing matching objects and mappings.

## ST03N extracts

ST03N collection is manual, including for connected systems. Choose the workload period and relevant instances in SAP, then prepare separate lists:

| SAP profile | Upload category | Values |
|---|---|---|
| Transaction Profile | **Transaction profile** | Transaction codes and report names |
| RFC Server Profile, Function Module tab | **RFC server: Function Module** | Function-module names |
| RFC Server Profile, Transaction tab | **RFC server: Transaction** | Transaction names shown by that tab |

!!! warning "Use RFC Server, not RFC Client"
    RFC Client Profile can describe calls to another SAP system. A same-name function module in the reviewed system is not proof of local execution.

Every ST03N file must contain exactly one column headed `ObjectName`. `Object Name` and `OBJECT_NAME` are accepted equivalents. `Transaction` or `Function Module` is not an alternative heading.

| ObjectName |
|---|
| ZSALES |
| ZSALES_DAILY_REPORT |
| ZMONTH_END_REPORT |

Paste one name per row. Do not include totals, descriptions, or additional columns. For Transaction Profile, check the task-type selection; dialog-only data can omit other activity.

Enter **Period label (optional)** before uploading if you want to record a description such as `January to March 2026`. It is stored with those files. It does not filter rows or establish a precise last-used date.

Short retention limits what the extracts can establish. An object absent from three months of workload might still be part of a quarterly or annual process.

## Job extracts

### Choose the source

**Connected system** reads job programs from the chosen **Job system**. **From** and **Through** are inclusive actual-start dates, not creation or scheduling dates.

**Uploaded extracts** requires separate TBTCO and TBTCP files. You do not need to join them in Excel.

| Upload | Fields | Notes |
|---|---|---|
| **TBTCO headers** | `JOBNAME`, `JOBCOUNT`, `STRTDATE`, `STRTTIME`, `STATUS` | Job identity is required. Actual start date is needed for statuses other than included released/scheduled jobs. Start time is optional. Status is needed to recognize released/scheduled jobs. |
| **TBTCP steps** | `JOBNAME`, `JOBCOUNT`, `STEPCOUNT`, `PROGNAME` | Job identity and ABAP program are required. Step count is recommended. |

Match both job name and job count. The same job name can have many occurrences; matching the name alone is not sufficient. Numeric job counts and missing leading zeros are handled during import.

Keep all relevant ABAP steps, including failed/cancelled runs. External-command-only steps do not provide an ABAP program for this analysis.

### Include released or scheduled jobs

Both job sources offer two independent checkboxes, unchecked by default:

| Option | SAP status | Effect |
|---|---|---|
| **Consider released jobs** | `S` | Includes jobs released and waiting for their start condition |
| **Consider scheduled jobs** | `P` | Includes scheduled/planned jobs not yet released |

These statuses can count as planned usage even without a valid actual start date. They are useful for monthly jobs whose previous run has already disappeared from retained history. They do not prove that the job executed or will execute successfully.

In connected mode, included released/scheduled jobs are not restricted by the actual-start-date range. For uploads, export their TBTCO headers with status `S` and/or `P` **without a STRTDATE restriction**, and include their matching TBTCP steps. You can add these as extra files alongside the actual-run extracts.

Uploaded files are evaluated locally. A checkbox cannot recover a job omitted from the export. For other statuses, blank, zero, or invalid start dates are reported as issues rather than treated as execution evidence.

## Keep evidence consistent

Use job headers and steps from the same system. Use a matching Repository system for name resolution and a matching Dependency system for relationships. Retain the origin and extraction period in your review records so other reviewers understand what the results cover.

Continue with [Run an analysis](#run-a-repository-usage-analysis), then [Review and export results](#review-and-export-repository-usage-results).

# Run Repository Usage Dependency Checks

Dependencies extends the usage evidence by following relationships between repository objects. It answers a different question from workload collection: which additional objects are needed by code already considered Used?

Finish Discovery, then process ST03N or Jobs or [upload manual Used decisions](#review-and-export-repository-usage-results). **Analyse / Resume** becomes available with a usable usage match from a completed or partial evidence stage, a manual Used object, or pending recalculation after manual changes. Clearing all starting points does not prevent that recalculation.

## How usage spreads

Suppose a Used report calls a class, and the class uses a table. Dependency checks can establish the class and table as Used even when neither appears by name in your workload exports.

The direction matters. A reference from object A to object B can establish B as Used when A is Used. Knowing B is Used does not, by itself, establish every caller of B as Used.

Where-used and object relations contribute relationships where supported by the selected SAP system. The analysis chooses the available capabilities; you do not have to select an API.

Some dynamically constructed calls and special activation/binding mechanisms might not be represented. An empty lookup does not prove the object is unused. Listing an object in Discovery also does not guarantee that its relationships can be read on that system.

Manual decisions take precedence over collected evidence and relationships. A manually Used object is a starting point; a manually Unclear object cannot become Used or propagate usage onward. After uploading changes, a fresh calculation rebuilds derived usage while retaining cached relationships. A data element used only by a cleared report becomes Unclear unless independently supported. See [Upload usage decisions](#review-and-export-repository-usage-results) for the spreadsheet rules.

## Choose the system and load

Select a connected **Dependency system** with objects and code matching the review. A recent production copy can be suitable even when the usage files came from production.

**Concurrent SAP checks** controls the number of simultaneous lookups. Its default is `5`, with an allowed range of 1 to 20. Reduce it to lower SAP load or investigate slow requests. Increasing it does not change the evidence rules.

## Choose a processing mode

| Mode | SAP lookups | Existing results |
|---|---|---|
| Both checkboxes clear | Reuses successful checks, retries failures, and reads newly needed relationships | Retained and reassessed against current usage evidence |
| **Only process failed/empty refs** | Retries previously recorded failures or empty lookups only | Other checks and existing relationships are retained |
| **Refresh dependency cache** | Reads dependency information again after confirmation | Previous dependency cache and collected relationships are cleared; direct ST03N/job evidence remains |

### Normal processing

Use a normal run for the first dependency check and after adding ST03N/job evidence or changing manual decisions in the same code landscape. A newly Used object may need a relationship that has never been collected. Normal processing can obtain it without repeating successful cached lookups.

### Selective retry

Use **Only process failed/empty refs** to revisit missing or unsuccessful results while preserving the rest of the review. Empty means the earlier lookup returned no retained relationships; an empty result is not necessarily an error.

The retry list is chosen when you start. Each selected check is retried once during that run, even if it is still empty or unsuccessful. Other cached relationships remain available for reassessing usage through subsequent passes.

This mode does not request newly needed lookups that were never checked before. If you also need those relationships, follow with a normal run.

If no matching checks exist, an OK-only notification appears and no run starts.

### Full refresh

Use **Refresh dependency cache** when code has changed or the dependency system has been refreshed from a different source. It deliberately discards dependency lookup results so SAP is queried again.

Selecting a different Dependency system also clears the previous system's dependency cache after confirmation. Do not reuse relationships from an unrelated or differently versioned system as if they described the current code.

Full refresh and selective retry are mutually exclusive. Their checkboxes automatically clear when a run starts because they are one-run requests. The chosen processing mode remains part of the active run; an unchecked box after starting does not cancel it.

## Understand the passes and counters

Each pass checks the selected relationships and reassesses the Used set. More Used objects can lead to another pass. Processing ends when a pass finds no further Used objects.

| Display | Meaning |
|---|---|
| **Pass** | The current round of dependency reassessment |
| **Checks** | Lookups in that pass, not unique inventory objects. Where-used and outgoing relationships are separate checks. |
| **Used / Unclear** | Inventory counts from the latest reassessment; they update at pass boundaries |
| **Cached checks reused** | Checks reused in the current pass, not the total cache stored for the analysis |
| **Failed this pass** | Unsuccessful lookups in the current pass |
| **Pass history** | The number of additional Used objects found in each completed pass |

For selective retry, the check total is the saved retry-list size. It can differ from both the total inventory and the Unclear count. A zero reused-cache counter does not mean other cached relationships were deleted.

## Pause, resume, and handle issues

Choose **Pause**, or close the panel. In-flight requests can take time to settle. Resume continues saved progress, including a selective run's retry list and completed attempts.

Open **Issues** to filter failed lookups by source, object, type, or message. Export a filtered XLSX/CSV review list if several objects share the same cause. Resolve connection, authorization, missing-object, or system-alignment problems before retrying.

A successful retry removes its error row. A failed lookup does not erase independent evidence that already established an object as Used. A partial run keeps its successful results but still has review gaps.

## Change evidence without discarding the cache

Resetting or reprocessing ST03N/Jobs preserves dependency caches and relationships, but clears the old pass checkpoint. A normal dependency run then reassesses the current evidence and fetches only newly needed or unsuccessful checks.

Manual decisions survive ST03N/Jobs reprocessing, dependency-cache refresh, and Dependency system changes. **Reset** in Dependencies clears the dependency lookup cache and collected relationships while keeping Discovery, direct evidence, and manual decisions. Reset Discovery clears the manual decisions with the inventory. See [Run an analysis](#run-a-repository-usage-analysis) for the full reset table, or [Review and export results](#review-and-export-repository-usage-results) for interpreting the outcome.

# Review and Export Repository Usage Results

Use the Inventory and Issues tabs together. Inventory shows the usage decision and its evidence. Issues shows input or lookup gaps that can affect that decision.

## Read the Inventory tab

| Column | What it tells you |
|---|---|
| **Object / Type / Package** | The discovered object identity and ownership scope |
| **Function group** | The owner of an individual function module |
| **Status** | Used or Unclear under the current evidence and any manual decision |
| **Reasons** | Manual decisions, independent observations and relationships supporting the result, or an ambiguous match requiring review |
| **Latest observed** | Latest available valid actual job-start date associated with the object |
| **Observation periods** | Labels saved with uploaded workload files; not calculated execution dates |

Objects with the same name but different types are separate rows. A transaction-profile name that matches a discovered transaction and another discovered type is ambiguous; that observation does not mark either Used. A uniquely discovered transaction can count without an identifiable underlying program. Independent evidence may still establish usage for an ambiguous object.

A used FM marks its own row and its owning function group Used, not all sibling FMs. Likewise, a relationship from a Used object establishes a dependency's use, not the use of every caller of that dependency.

An included released/scheduled job is planned-usage evidence. Read its reason rather than interpreting Used as proof of a successful execution.

## Interpret dates carefully

ST03N period labels describe the extracts you supplied. They do not establish an exact last-used date. Released/scheduled evidence with no valid actual start date also leaves Latest observed blank unless other direct evidence supplies a date.

Dependency propagation does not copy a caller's observed date to every object it uses. A blank date alongside Used can therefore be expected.

## Filter and sort the review list

Choose **All**, **Used**, or **Unclear** in **View**. Add column-header filters to narrow the selected view and click a column heading to sort it.

Header filters match prefixes by default. Add a trailing space for an exact match, or use `*` and `?` wildcards.

| Filter | Example result |
|---|---|
| `CL` in Type | Types starting with CL |
| `CLAS ` in Type | Exactly CLAS |
| `ZSALES*` in Object | Names starting with ZSALES |

**Showing ... of ...** reports the number of visible rows against the table total. **Clear filters** removes the inventory filters and returns View to All.

Filters and sorting are saved per analysis. The Inventory and Issues tabs keep separate table choices.

## Export inventory

Choose one export scope:

- **All objects** exports the inventory, regardless of current filters.
- **Filtered objects** exports the rows currently visible under the view and column filters.
- **Unclear objects** exports all Unclear inventory rows, regardless of current table filters.

Select **XLSX** or **CSV**, choose **Export**, and select a destination. The export starts with **Selected** and includes repository identity, ownership, status, reasons, observed dates, period labels, and **Analysis ID**. Use CSV for a review set that exceeds Excel's worksheet limits.

You can export while work is incomplete, but the file is a snapshot of the results available at that time, not proof the review finished successfully.

## Upload usage decisions from a spreadsheet

1. Export the inventory as XLSX or CSV. All, Filtered, and Unclear exports can be uploaded back.
2. Edit only **Selected**, the first column. Keep **Repository Key** and **Analysis ID** intact.
3. Open the same saved analysis and choose **Upload usage changes** beside Export. Pause any active processing first.
4. Review the upload summary and choose **Run Dependencies**, or run Dependencies later with both cache checkboxes clear. Select a Dependency system first if one has not been saved.

| Selected value | Effect on upload |
|---|---|
| `X` | Marks a currently Unclear object Used with reason **Manually marked as used by user**. Already Used objects are left unchanged, without adding a manual override. |
| `clear` | Sets the object Unclear with reason **Manually set to unclear by user**, even if existing observations or dependencies establish usage. This also records a decision for an already Unclear object. |
| Blank | Leaves the current decision unchanged; it does not clear a status or remove an override. |
| `Already marked as used` | Prefilled on Used rows for information only. Leaves the current decision unchanged, even if its status has changed since export. |

Selections ignore case and surrounding spaces. Omitted rows stay unchanged. Editing Status, Reasons, or other descriptive columns does not change the decision or create evidence. All `X` decisions use the current pre-upload statuses, not spreadsheet row order: if you clear a report and put `X` on its already Used dependency in the same upload, that `X` is a no-op. Rerun, then explicitly mark the now-Unclear dependency if you want an independent manual Used decision.

Uploads match the full repository key, not object name alone. Files from another analysis, unknown keys, invalid selections, conflicting duplicate instructions, formulas or rich cells, and multiple populated worksheets are rejected before any decisions are applied. Repeated identical instructions are applied once. Older exports without Selected or Analysis ID must be exported again.

### How manual decisions affect dependencies

Manual decisions are saved separately from the original evidence and take precedence during recalculation:

- **Manually Used** objects stay Used and provide starting points for dependency propagation, even without ST03N or job observations.
- **Manually Unclear** objects stay Unclear despite observations or references from Used objects, and do not pass usage onward.
- Other objects are reassessed from current evidence, manual Used starting points, and cached relationships. Clearing the only Used report that references a data element makes that element Unclear unless another Used caller, direct evidence, or a manual Used decision supports it. Orphan dependency cycles do not keep themselves Used.

The original observations and relationship caches are retained. Actual decision changes discard the old dependency checkpoint and show a recalculation reminder, so resuming cannot restore a stale Used set. The reminder clears when dependency calculation finishes; check Issues if the run is partial.

To reverse a manual Unclear decision, upload `X`; to reverse a manual Used decision, upload `clear`. Neither action returns the object to automatic classification. Resetting or reprocessing ST03N, Jobs, or Dependencies retains manual decisions. **Reset Discovery** clears them along with the inventory.

A manual Unclear decision is not proof that the object is unused, and it does not delete its historical evidence or change anything in SAP.

## Investigate the Issues tab

The Issues tab is a separate, filterable table, not a history of every past failure.

| Column | Use it to find |
|---|---|
| **Stage** | Discovery, ST03N, Jobs, or Dependencies problems |
| **Source** | A particular upload category, where-used lookup, or relations check |
| **Object / Type / Package** | Affected repository objects where that information is available |
| **File** | The input extract requiring attention |
| **Issue** | The diagnostic explaining the unresolved match or failed collection |

Some collection messages have no object or file context, so those cells can be blank. Filter the Stage, Source, or Issue text instead.

Use the Issues tab's own **Clear filters**, **All issues / Filtered issues**, format selector, and **Export** controls. XLSX and CSV exports include the structured columns, making it easier to group repeated causes or share a focused list with the responsible team.

### What to do with common issues

| Issue | Suggested action |
|---|---|
| Missing or unexpected headings | Use the matching template and the [input-data rules](#prepare-repository-usage-input-data). ST03N requires exactly one ObjectName column. |
| Unresolved or ambiguous workload name | Check the profile, object type, repository scope, and matching Repository system. Do not assume one same-name object proves usage of another type. |
| Job header or step cannot be matched | Check that both exports came from the same system and contain matching JOBNAME and JOBCOUNT values. |
| Missing or invalid job start date | Supply valid actual-run data, or include eligible released/scheduled jobs with their matching status option. |
| Dependency object cannot be resolved | Check existence and type in the chosen Dependency system. A discovered object can exist in the inventory but be absent or unavailable in that system's lookup. |
| Authorization, connection, or lookup failure | Resolve the reported cause, then retry normally or use selective retry. |

Successful dependency retries remove their error rows. Input issues are updated as their stage is processed. Saved unresolved ST03N matches are also reassessed while the analysis is idle; resolved matches clear, while ambiguity remains visible. An active run is not silently rewritten to clear diagnostics.

## Understand completion status

- **Complete** means that stage finished without outstanding recorded issues; it does not mean every inventory object became Used.
- **Partial** means results are available but there are unresolved input or lookup issues. All uploaded files may still have been processed.
- **Paused / Interrupted** means work can continue from saved progress.
- **Failed** means the stage stopped with an error that should be reviewed before retrying.

Review the individual issues and evidence coverage, not just the completion label. An error-free, empty where-used result is not proof of non-use.

## Build a defensible review

1. Record the inventory scope, evidence systems, workload periods, and job retention limits.
2. Review Used reasons, especially planned-job evidence and inferred dependencies.
3. Resolve broad collection or matching issues before treating the remaining Unclear list as a cleanup candidate list.
4. Check infrequent, seasonal, dynamic, externally triggered, and specially bound functionality with its owners.
5. Export the agreed review set and preserve the decision context outside the tool.

The analysis supports investigation. It does not perform deletion or replace your organization's approval and change-management process.

# ABAP Test Cockpit (ATC) Analysis

ATC is SAP's built-in code quality framework — the same checks you run in SE80 or Eclipse ADT, but integrated directly into VS Code. It scans your ABAP objects for coding violations, security issues, performance problems, and (optionally) S/4HANA compatibility.

## Running ATC

With an ABAP file open, use any of these methods:

- **Keyboard:** `Ctrl+Shift+F2`
- **Command Palette:** `ABAP FS: Run ABAP Test Cockpit`
- **Copilot chat:** *"Run ATC on this file"*

Findings appear immediately as colored underlines in the editor, and in the **ATC Findings** panel (Activity Bar → ABAP FS → ATC Finds).

## Working with Results

Click any finding in the ATC panel to jump to the affected line. From there you can:

| Action | How |
|---|---|
| Read check documentation | Click **Show documentation** on the finding |
| Apply a quick fix | Click the lightbulb / use `Ctrl+.` on the underlined code |
| Get an AI-suggested fix | Ask Copilot: *"Fix this ATC finding"* |
| Request an exemption | Right-click a finding → **Request exemption** (single or bulk) |
| Hide exempted findings | Toggle **Filter exempted** in the panel toolbar |
| Re-run after saving | Toggle **Auto-refresh** in the panel toolbar |

## Enhancement Decorations

When viewing standard SAP code, 🎯 markers show where customer enhancements (BADIs, implicit enhancements, etc.) are active. Hover for details, or click the link to open the enhancement source directly.

## Configuring the Check Variant

The check variant controls which rules ATC applies — just like choosing a variant in transaction `ATC` or SE80. To set a default variant per connection:

1. Open **ABAP FS: Connection Manager**
2. Edit the connection
3. Set the **ATC Variant** field (e.g., `DEFAULT`, `S4HANA_READINESS`, or your custom variant)

Or add it directly to `settings.json`:

```json
"atcVariant": "S4HANA_READINESS"
```

## S/4HANA Migration Workflow

To check custom code for S/4HANA compatibility, set the variant to `S4HANA_READINESS`. ATC will then flag removed APIs, changed interfaces, and deprecated features on every run.

Recommended workflow:

1. Use the [S/4HANA Readiness Dashboard](#s4hana-readiness-dashboard) to identify all affected objects
2. Open each object and run ATC (`Ctrl+Shift+F2`) for detailed findings
3. Ask Copilot to fix the flagged issues based on the ATC documentation

# ABAP Cleaner Integration

ABAP Cleaner automatically formats and cleans up ABAP code — fixing indentation, modernizing syntax, and applying configurable cleanup rules in one step.

## Setup

ABAP Cleaner requires its standalone command-line tool (`abap-cleanerc.exe`).

1. Download ABAP Cleaner from [github.com/SAP/abap-cleaner](https://github.com/SAP/abap-cleaner) and extract it to a folder.
2. Open the Command Palette (`Ctrl+Shift+P`) and run **ABAP FS: Setup ABAP Cleaner Integration**.
3. Enter the path to `abap-cleanerc.exe` when prompted.

## Cleaning Code

With an ABAP file open, use any of these methods:

| Method | Action |
|---|---|
| Keyboard shortcut | `Ctrl+Shift+Alt+F` |
| Format on save | `Shift+Alt+F` (standard VS Code format — triggers ABAP Cleaner if configured as formatter) |
| Command Palette | **ABAP FS: Clean ABAP Code with ABAP Cleaner** |
| Toolbar button | Click the Cleaner button in the editor toolbar |

To clean only selected lines, select the code first, then trigger the command.

## What It Does

- Applies all configured ABAP Cleaner rules to the file
- Respects a custom cleanup profile if one is configured
- Targets the ABAP release you specify (avoids using syntax unavailable on your system)
- Reports which rules were applied and how many lines changed

## Configuration

In VS Code settings (`Ctrl+,`), search for **ABAP Cleaner** to configure:

- **Executable path** — path to `abap-cleanerc.exe`
- **Profile** — custom cleanup profile file (optional)
- **Target release** — ABAP release to target (e.g. `757`)
- **Clean on save** — automatically clean every time you save an ABAP file

# Syntax Validation

ABAP FS validates your code in real time — no need to run a separate syntax check. Errors appear as you type, directly in the editor and in the Problems panel.

## When it runs

Syntax checking triggers automatically on:

- **Open** — when you open an ABAP file
- **Edit** — as you type
- **Save** — when you save changes
- **Activate** — when activating the object

## Viewing errors

| Where | How to open |
|---|---|
| Inline underlines | Hover over the underlined code for details |
| Problems panel | `Ctrl+Shift+M` |
| Error lens (inline) | Shown automatically next to the offending line |

## Fixing errors

- **Quick Fix** — press `Ctrl+.` on an error to see available fixes
- **AI Chat fix** — click the sparkle icon next to an error to open an inline AI chat for a suggested fix
- **Jump to next error** — `F8` / `Shift+F8` to cycle through problems

# Where-Used Analysis

The VS Code equivalent of **Ctrl+Shift+F3** (Where-Used List) in SAP GUI. Finds every place an object, method, variable, or symbol is referenced across the entire system.

## How to Use

**Option 1 — Editor shortcut:**
1. Place the cursor on any symbol (class name, method, variable, etc.)
2. Press `Shift+F12` (Find All References) or right-click → **Find All References**
3. Results appear in the References panel with file locations and code snippets

**Option 2 — Ask Copilot:**
> "Where is `BAPI_USER_GET_DETAIL` used?"
> "Find all usages of method `FACTORY` in `ZCL_MY_CLASS`"

## Filtering Results

For large result sets (1,000+ references), filters prevent having to page through SAP standard objects to find your custom code:

| Filter | What it does |
|--------|-------------|
| Exclude standard objects | Shows only Z\* / Y\* custom code |
| Object type | Restrict to programs, classes, interfaces, etc. |
| Object name pattern | e.g. `Z*INVOICE*` to narrow by naming convention |

> **Tip:** Custom Z/Y objects often appear at the end of large result sets. Apply the "exclude standard objects" filter to jump straight to them.

## Compared to SAP GUI

| SAP GUI (Ctrl+Shift+F3) | VS Code |
|-------------------------|---------|
| Modal dialog, one object at a time | Inline results panel, stays open |
| No snippet preview | Shows code context around each reference |
| No pattern filtering | Filter by type, name pattern, custom-only |
| Paginated per transaction | Pagination + filters in one view |

# ABAP Debugging

Debug ABAP programs directly inside VS Code — no SAP GUI required. You get the same core capabilities as the SAP GUI debugger (breakpoints, stepping, variable inspection, call stack) with a modern editor experience and Copilot integration.

> 💡 **See also:** [Debug Recording & Replay](#recording-a-session) — record a session and replay it offline with step-back support.

---

## vs. SAP GUI Debugger

| Feature | SAP GUI Debugger | VS Code (ABAP FS) |
|---|---|---|
| Breakpoints | Click in editor | Click in gutter or via Copilot |
| Conditional breakpoints | ✅ | ✅ |
| Variable inspection | Manual navigation | Pattern filtering, auto-expand |
| Step controls | Toolbar buttons | Keyboard shortcuts (F5–F8) |
| Call stack | ✅ | ✅ |
| Multi-thread | Limited | Up to 20 concurrent threads |
| AI assistance | ❌ | ✅ via Copilot |

---

## Starting a Debug Session

1. Open the ABAP object in VS Code.
2. Set at least one breakpoint (see below).
3. Ask Copilot **"Start debugging session"** — or use the Debug panel.
4. Trigger execution in the SAP system (run the transaction, report, etc.).
5. VS Code halts at the first breakpoint.

> ⚠️ **Production systems:** Starting a debug session on a production system prompts a confirmation dialog. Production debugging risks data exposure and performance impact. Use SAP GUI instead.

---

## Breakpoints

**Setting a breakpoint:** Click in the left gutter next to a line number — a red dot appears, identical to any VS Code language.

**Conditional breakpoints:** Right-click the gutter → *Add Conditional Breakpoint* → enter an ABAP expression. Execution pauses only when the condition is true.

**Jump to cursor:** Press **Shift+F12** to resume execution and halt at the current cursor position (equivalent to *Breakpoint at Cursor* in SAP GUI).

---

## Step Controls

| Action | Shortcut | SAP GUI Equivalent |
|---|---|---|
| Continue (run to next breakpoint) | **F5** | F8 |
| Step Over (execute line, skip into calls) | **F6** | F6 |
| Step Into (enter method/function) | **F7** | F5 |
| Step Return (finish current method) | **F8** | — |
| Jump to Line | — | *Goto Line* |

---

## Variable Inspection

Open the **Variables** panel in the Debug sidebar. Variables are grouped by scope: *Local Variables*, *Global Variables*, *SY fields*, etc.

**Filtering by pattern** — useful in large programs:

- `LT_*` — show all internal tables
- `LS_*` — show all structures
- `GV_*` — show all global variables

**Auto-expand:** Structures and tables expand inline so you can see component values without navigating into each one.

**Expression evaluation:** Type any ABAP variable or expression in the *Watch* panel or Debug Console to evaluate it at the current breakpoint.

**Via Copilot:** Ask naturally — *"Show me the value of lt_data"*, *"Expand ls_header"*, *"Show all variables starting with LT\_"*.

---

## Call Stack

The **Call Stack** panel lists every active stack frame with the program name, method, and line number. Click any frame to inspect local variables at that level — equivalent to navigating frames in the SAP GUI debugger.

---

## Multi-Thread Debugging

VS Code supports up to **20 concurrent debug threads** (configurable). Each thread appears as a separate entry in the Call Stack panel. This is useful when debugging background jobs or parallel processing scenarios that are difficult to debug in SAP GUI.

﻿# Debug Recording & Replay

> ⚠️ **BETA FEATURE** — Please report any issues.

Record a live ABAP debug session and replay it offline — forward and backward — like a DVR. No SAP connection needed during replay.

**When is this useful?**

- You stepped too far and want to go back without restarting
- You want to share a bug reproduction with a colleague
- You need to analyse a complex execution path at your own pace

---

## Recording a Session

> Each step takes ~1–3 seconds longer than normal because the extension captures all variable data before SAP discards it.

1. Start a debug session as usual (set breakpoints, attach to user/terminal)
2. Open the Command Palette (`Ctrl+Shift+P`) → **ABAP FS: Start Debug Recording**
3. Step through your code normally — every step is captured
4. `Ctrl+Shift+P` → **ABAP FS: Stop Debug Recording**
5. At the prompt, choose **Save** (plain `.abaprecord`) or **Compress & Save** (`.abaprecord.gz`, ~80–95% smaller)

**What is captured per step:**

- Full call stack with source references
- All variables across all scopes (Local, Global, SY) — structures expanded, tables up to 2,000 rows
- Source file contents for offline viewing

---

## Replaying a Recording

1. `Ctrl+Shift+P` → **ABAP FS: Replay Debug Recording**
2. Select a `.abaprecord` or `.abaprecord.gz` file — both are handled automatically
3. The replay session opens showing code, stack, and variables exactly as recorded

**Replay controls:**

| Action | Shortcut |
|--------|----------|
| Step forward (next snapshot) | `F7`, `F10`, or `F11` |
| Step back (previous snapshot) | `Shift+F7` or `Shift+F11` |
| Jump to end | `F5` (Continue) |
| Jump to start | Reverse Continue |
| Close session | Terminate |

> In replay mode all three step buttons (Step Over / Into / Out) do the same thing: move to the next recorded snapshot.

You can inspect variables, expand structures, browse table rows, evaluate expressions, and hover over variables — all without a SAP connection.

---

## Compression

Large sessions can produce files tens of MB in size. Use gzip to reduce storage and sharing size.

| Command | Description |
|---------|-------------|
| **ABAP FS: Compress Debug Recording** | Compress an existing `.abaprecord` → `.abaprecord.gz` |
| **ABAP FS: Decompress Debug Recording** | Convert `.abaprecord.gz` back to plain JSON |

After compression the extension shows the size reduction (e.g. *42 MB → 3.2 MB, 92% smaller*). Both formats are fully interchangeable.

---

## All Commands

| Command | Description |
|---------|-------------|
| `ABAP FS: Start Debug Recording` | Begin recording the active debug session |
| `ABAP FS: Stop Debug Recording` | Stop and save (plain or compressed) |
| `ABAP FS: Replay Debug Recording` | Open and replay a recording file |
| `ABAP FS: Compress Debug Recording` | Compress an existing `.abaprecord` file |
| `ABAP FS: Decompress Debug Recording` | Decompress a `.abaprecord.gz` file |

---

## Limitations

| Limitation | Detail |
|------------|--------|
| Table rows | First 2,000 rows captured; remainder skipped (marked in replay) |
| Variable depth | Structures/tables beyond 4 levels deep are not expanded |
| Source unavailable | Shows `[source unavailable]` if caching failed during recording |
| No conditional breakpoints | Replay only steps through what was recorded |
| Step speed | ~1–3 seconds per step during recording (variable capture overhead) |

# SQL Query Execution

Query SAP tables directly from VS Code — the equivalent of SE16N or DBACOCKPIT, but driven by natural language and integrated with Copilot.

## How to Use

Open the Copilot chat (`Ctrl+Alt+I`) and describe what you want:

- *"Show me the first 10 records from MARA"*
- *"Query USR02 where the username starts with Z"*
- *"Compare open purchase orders in EKKO for vendor 1000"*

Copilot builds and executes the ABAP SQL query, then displays results in an interactive table in the editor.

## Working with Results

The result table supports:

| Action | How |
|---|---|
| Sort by column | Click a column header (click again to reverse) |
| Multi-column sort | Hold `Shift` and click additional headers |
| Filter rows | Type in the filter box — supports wildcards `*` and `?` |
| Export | Use the export button in the result toolbar |

You can also ask Copilot to refine results after the initial query: *"Now filter by plant 1000"* or *"Sort by creation date descending"*.

## Display Modes

**UI mode** (default) — results appear in a webview for you to explore interactively. Data stays in VS Code.

**Internal mode** — results are sent back to Copilot for further analysis (e.g., *"find duplicates"*, *"summarize by material type"*). Copilot automatically selects this mode when analysis is needed.

## Production System Protection

When Copilot would send data back to itself from a **production system**, a confirmation dialog appears:

- **Run & send to Copilot** — proceed with analysis
- **Run & show in UI only** — display results without sharing data with Copilot
- **Configure for this connection** — choose whether to allow internal SQL for the current session or across workspaces; an allow choice also applies to the current query
- **Cancel**

This prevents sensitive production data from being inadvertently included in the AI context.

To configure a connection before running a query, open the Command Palette and run **ABAP FS: Configure Production SQL Permission**. Select a connected SAP system, then choose:

- **Allow in this session** — skip the confirmation until the current extension session ends
- **Allow always** — store the permission in your global VS Code settings and apply it across workspaces
- **Reset preference** — clear both the session and global permission for that connection

Permissions are stored per connection ID. If neither a session nor global permission exists, internal queries continue to show the production confirmation dialog. UI-only queries and file exports are unchanged.

## Notes

- **Row limit:** Default 1000 rows, maximum 50,000. Copilot manages this automatically — the ABAP SQL `UP TO x ROWS` clause is not supported via ADT, so use natural language like *"limit to 500 rows"* instead.
- **Not just SAP data:** The same result viewer can display any structured data — JIRA issues, task lists, comparison tables — that Copilot assembles during a conversation.

# SAP Data Workbooks (.sapwb)

SAP Data Workbooks are VS Code notebooks that combine ABAP SQL queries, JavaScript processing, and Markdown in a single reusable `.sapwb` file. Use them for multi-step data analysis, data quality checks, and cross-system comparisons.

## Creating a Workbook

1. Open the Command Palette (`Ctrl+Shift+P`)
2. Run **ABAP FS: New SAP Data Workbook**

Alternatively, create any file with the `.sapwb` extension, or ask Copilot: *"Create a workbook to analyze material master data quality."*

## Cell Types

| Type | Purpose |
|------|---------|
| **Markdown** | Section headers, notes, documentation |
| **ABAP SQL** | Query SAP tables (`SELECT` and `WITH` only — no DML) |
| **JavaScript** | Process, filter, or compare results from earlier cells |

## Key Concepts

**Running cells**

- Run a single cell with the run button or `Shift+Enter`. If the cell has no system (see *System markers*), you are prompted to select a SAP system.
- **Run All** (`Ctrl+Shift+Enter`) uses the system markers. It shows the plan once (e.g. *Cells 3-22 -> dev, Cells 24-47 -> qas*) and runs every SQL cell on its system. SQL cells before the first marker use a system you pick once.
- When a JavaScript cell fails, its error message is shown in the cell output and the following cells are skipped.

**Naming cells**

Click `#n` in a cell's status bar to give it a name (letters, digits and `_`, unique in the workbook). Names are saved in the `.sapwb` file and keep working when cells are inserted, moved or deleted. When you rename a cell, ABAP FS offers to update the references in other cells. The name is also used to label the cell's output when you [export](#exporting-a-workbook), so a short descriptive name makes the exported files easier to read.

**Referencing results between cells**

- In **JavaScript**: `cells.<name>.result` (also `cells["name"]`, or `cells[N]` by position: 0-based, counting markdown cells). Write references literally; only the cells you reference are passed to the cell. Each entry also has `.system` (the system an SQL cell ran on), `.index` and `.name`.
- In **ABAP SQL**: interpolate earlier results with `${cells.<name>.result.FIELD}` (or `${cells[N].result.FIELD}`). Strings are auto-quoted; arrays are auto-joined for `IN` clauses. The path after `.result` must be field names / indexes, e.g. `.ROLE_NAME` or `.rows[0].MATNR` — expressions are not evaluated.

```sql
-- params is a JavaScript cell that returns an array with a MATNRS property
SELECT matnr, werks FROM marc
  WHERE matnr IN (${cells.params.result.MATNRS})
```

**System markers**

System markers belong to ABAP SQL cells: JavaScript and markdown cells do not talk to SAP and have no system. Click the system item in an SQL cell's status bar (or run **SAP Data Workbook: Set System From This Cell…**) and pick an ABAP FS connection: connected systems are listed first, then the cell's current system, then systems that are configured but not connected. That SQL cell and every following SQL cell run on that system until the next marker. The status bar shows `dev ▸` on a marker and `dev (from #2)` on the SQL cells it covers; pick **Remove the system marker** to delete one.

If a marker names a system that is not connected, **Run All** asks which connected system to use instead and updates the marker. **SAP Data Workbook: Show Run Plan** lists every cell with the system it will use.

**Row limits**

Each SQL cell has a configurable row limit (default: 1000). Click `Rows: 1000` in the cell's status bar or run **SAP Data Workbook: Set Cell Row Limit**.

**Copilot and cell settings**

Copilot's notebook tools edit cell content but cannot see or set a cell's name, system marker or row limit. ABAP FS adds the **abapfs_workbook_cell_settings** tool for that: Copilot creates the cells, then sets every system, row limit and name in one call, so a cross-system workbook is ready for Run All without clicking markers. The tool:

- reads every cell's name, own or inherited system and row limit when called with only the workbook path;
- accepts only `.sapwb` files, and changes nothing if any requested setting is invalid (unknown cell, duplicate name, a system or row limit on a JavaScript or markdown cell, a row limit outside 1–100,000);
- saves a system that is not connected, but warns Copilot so it can tell you;
- applies all changes as one edit (one Undo), and saves the workbook unless it already had unsaved changes.

It is also available to other AI tools through the [MCP server](#mcp-server-for-external-ai-tools).

## Formatted Output

A JavaScript cell can return more than a plain table. The `display` helper is available in every JavaScript cell:

| Helper | Shows | Later cells receive |
|---|---|---|
| `display.table(rows, { wrap, highlight, title, limit })` | A table. `wrap` wraps long values; `highlight` colours cells whose whole value is `RED`/`FAIL`/`ERROR`, `YELLOW`/`WARN`, `GREEN`/`PASS`/`OK` or `INFO`; `limit` shows up to 5000 rows | the rows |
| `display.markdown(text)` | Formatted Markdown | the text |
| `display.html(html)` | HTML | the HTML |
| `display.json(value)` | Highlighted JSON | the value |
| `display.xml(value)` | Highlighted XML (an XML string is pretty-printed; rows/objects are converted) | the value |
| `display.text(text)` | Plain text | the text |
| `display.all(a, b, …)` | Several outputs in one cell | the first item with `data`, otherwise the first table |

Pass `{ data: x }` in the options to choose what later cells receive:

```javascript
// verdict headline + colour-coded summary; later cells read cells.summary.result.log
return display.all(
  display.markdown("## RED — 3 differences"),
  display.table(summary, { wrap: true, highlight: true, data: { summary, log } })
)
```

Tables wrap long values by default (setting `abapfs.workbook.tableWrap`). Dates are shown as `YYYY-MM-DD`.

## Exporting a Workbook

Click **Export…** in the workbook toolbar (or run **SAP Data Workbook: Export…**):

1. Tick what to include — any of **Data** (results of the cells that have run; all rows, not only the rows on screen), **Code** (SQL and JavaScript cells) and **Comments** (Markdown cells).
2. Pick a format: **PDF**, **HTML**, **JSON**, **XML**, **Excel**, **CSV**, **Word** or **Markdown**.

| Content | In the exported file |
|---|---|
| SQL and JavaScript cells | Labelled, syntax-highlighted code blocks (`ABAP SQL · name · system`) |
| `display.json` / `display.xml` output (and plain objects) | Code blocks, written exactly as produced |
| Tables, strings, `display.html`, `display.markdown` | Normal content (tables, paragraphs, formatted text) |
| Several outputs from `display.all` | All of them, in order |
| Markdown tables / fenced code in comment cells | Real tables / code blocks (PDF, Word) |

- **Excel:** one sheet per result table, plus *Contents* and *Code & Comments* sheets; status values are coloured.
- **CSV:** data only, one file per result table.
- **Names:** each output is labelled with its `display.*` `title` if it has one, otherwise the cell name, otherwise `<cell number>_result`. This is the Excel tab name (cut at 31 characters, `\ / ? * [ ] :` replaced by `_`, duplicates numbered), the CSV file suffix and the heading in the other formats. Name your cells, or give `display.table(rows, { title: "Open Orders" })` a title, and the exported file explains itself.
- **PDF / Word:** landscape; tables over 3,000 (PDF) / 2,000 (Word) rows are cut with a note — use Excel or CSV for all rows. The PDF uses the standard PDF fonts, so characters outside Western European languages appear as `?`.
- Results are kept in memory, so run the workbook before exporting data.

**Exporting a single cell:** run the cell, then click the export icon in the cell's toolbar (**Export Cell Output…**, next to the cell name tag). Only that cell is exported. Choose whether to include its **Data** (the output), its **Code** (the query or script that produced it), or both - both are ticked by default, so the exported file shows where its result came from. Then pick the format. The file is named `<workbook>_<cell name>`, or `<workbook>_cell<n>` if the cell has no name.

## Example: Data Quality Check

```
Cell 1 (Markdown):            # Material Data Quality Check
Cell 2 (ABAP SQL, "fert"):    SELECT matnr, mtart, meins FROM mara WHERE mtart = 'FERT'
Cell 3 (JavaScript, "check"): const rows = cells.fert.result;
                              const out = rows.filter(r => !r.MEINS);
                              out.MATNRS = out.length ? out.slice(0, 10).map(r => r.MATNR) : [''];
                              return out;
Cell 4 (ABAP SQL):            SELECT matnr, werks FROM marc
                                WHERE matnr IN (${cells.check.result.MATNRS})
```

## Example: Cross-System Comparison

Put a system marker on the first SQL cell of each section; Run All runs each section on its own system.

```
Cell 1 (Markdown):                         # Pricing conditions in DEV
Cell 2 (ABAP SQL, "dev_a005", system dev): SELECT KSCHL, VKORG, MATNR, KBETR FROM A005 WHERE KSCHL = 'ZPR1'
Cell 3 (Markdown):                         # Pricing conditions in QAS
Cell 4 (ABAP SQL, "qas_a005", system qas): SELECT KSCHL, VKORG, MATNR, KBETR FROM A005 WHERE KSCHL = 'ZPR1'
Cell 5 (JavaScript):                       if (cells.dev_a005.system === cells.qas_a005.system) return 'Both cells ran on the same system'
                                           const devMap = new Map(
                                             cells.dev_a005.result.map(r => [r.KSCHL + r.VKORG + r.MATNR, r])
                                           );
                                           return cells.qas_a005.result
                                             .filter(r => {
                                               const d = devMap.get(r.KSCHL + r.VKORG + r.MATNR);
                                               return d && d.KBETR !== r.KBETR;
                                             })
                                             .map(r => ({
                                               ...r,
                                               DEV_KBETR: devMap.get(r.KSCHL + r.VKORG + r.MATNR).KBETR
                                             }));
```

System markers store connection ids. A colleague whose connections have other names gets a prompt on Run All to map them to their own systems.

## Limitations

- SQL supports `SELECT` and `WITH` only — no `INSERT`, `UPDATE`, or `DELETE`
- String literals are limited to 255 characters (SAP ADT constraint)
- Avoid interpolating more than ~10 values into an `IN` clause — filter in a JavaScript cell instead
- Cancelling a cell shows "Interrupted" immediately, but the query continues running on the SAP side
- Results are kept in memory and lost when the workbook is closed

## Commands

| Command | Shortcut / Notes |
|---------|-----------------|
| `ABAP FS: New SAP Data Workbook` | Creates a new `.sapwb` file |
| `ABAP FS: SAP Data Workbook: Set Cell Row Limit` | Sets the row limit for an SQL cell (also: click `Rows:` in the status bar) |
| `ABAP FS: SAP Data Workbook: Name Cell…` | Names / renames a cell (also: click `#n` in the status bar) |
| `ABAP FS: SAP Data Workbook: Set System From This Cell…` | Sets or removes a system marker on an ABAP SQL cell (also: click the system in its status bar) |
| `ABAP FS: SAP Data Workbook: Show Run Plan (cell → system)` | Lists every cell with the system it will run on (toolbar button) |
| `ABAP FS: SAP Data Workbook: Collapse/Expand All Code` | Toolbar button; also separate *Collapse All Code* / *Expand All Code* commands |
| `ABAP FS: SAP Data Workbook: Collapse/Expand All Outputs` | Toolbar button; also separate *Collapse All Outputs* / *Expand All Outputs* commands |
| `ABAP FS: SAP Data Workbook: Export…` | Exports data / code / comments to PDF, HTML, JSON, XML, Excel, CSV, Word or Markdown (toolbar button) |

# Transport Request View

The Transport Request View is the VS Code equivalent of **SE09/SE10**. It lets you manage workbench and customising transports without leaving the editor.

**Open it:** Activity Bar → ABAP FS icon → **Transports** panel.

---

## What you can do

| Action | How |
|---|---|
| List your open transports | Panel opens automatically filtered to your user |
| List another user's transports | Click the filter icon and enter a username |
| Browse objects in a transport | Expand a transport node |
| Compare two transports | Right-click a transport → **Compare** |
| Copy transport number | Right-click → **Copy transport number** |
| Run ATC quality check | Right-click → **Run ATC** |
| Open in SAP GUI (SE09) | Right-click → **Open in GUI** |
| Release a transport | Right-click → **Release** |
| Delete a transport | Right-click → **Delete** |
| Change owner / add user | Right-click → **Change owner** / **Add user** |
| Link to source control | Right-click → **Add to source control** |
| Refresh the list | Click the refresh icon or press `F5` |

---

## Using Copilot to query transports

You can also ask Copilot in natural language:

- *"Show me my transports"*
- *"Get details for transport DEVK900123"*
- *"What objects are in DEVK900123?"*
- *"Compare transports DEVK900123 and DEVK900124"*

---

## Older SAP systems

If the ADT transport API is unavailable, the extension falls back to direct SQL queries against tables `E070`, `E071`, and `E071K` automatically — no configuration needed.

# Transport Object Operations

Work with individual objects inside a transport request directly from the **Transports** view in the sidebar.

## Accessing Object Actions

Right-click any object listed under a transport request to see available actions.

## Available Actions

| Action | What it does |
|---|---|
| **Open** | Opens the object in the editor |
| **Diff with current version** | Shows a side-by-side diff between the transported version and the current active version |
| **Reveal in Explorer** | Navigates to the object in the ABAP file explorer |

## Adding Objects to a Transport

Objects are added to a transport automatically when you save changes to an ABAP object that is assigned to a transport request. You can also manually assign an object:

1. Right-click the object in the explorer
2. Select **Add to Transport**
3. Choose the target transport request from the list

## Removing Objects from a Transport

1. Open the **Transports** view
2. Expand the transport request
3. Right-click the object you want to remove
4. Select **Remove from Transport**

> **Note:** Removing an object from a transport does not revert its source code — it only unlinks the object from that transport request.

# abapGit Integration

abapGit integration lets you manage Git version control for ABAP objects directly in VS Code, without leaving the editor.

## Opening the abapGit Panel

1. Click the **ABAP FS** icon in the Activity Bar (left sidebar).
2. Expand the **abapGit** section.

## Common Tasks

### Link an existing repository

1. In the abapGit panel, click **Link Repository**.
2. Enter the Git URL and select the SAP package to link.

### Create a new repository

1. Click **Create Repository**.
2. Provide the Git URL and target package.

### View staged/unstaged changes

The abapGit panel lists all changed ABAP objects. Each entry shows whether it is staged or unstaged.

### Stage and commit (Push)

1. Select objects to stage, or stage all changes.
2. Click **Push** — this commits and pushes to the remote Git repository.
3. Enter a commit message when prompted.

### Pull (update from Git)

1. Click **Pull** on the linked repository.
2. **Note:** Pull overwrites local ABAP objects with the version from Git. Unsaved local changes will be lost.

### Register with VS Code Source Control

Click **Register in VS Code SCM** to surface the repository in VS Code's built-in Source Control view (`Ctrl+Shift+G`), enabling diffs and history browsing alongside the ABAP FS panel.

#### SCM diff documents

ABAP FS registers the document provider used by these diffs when the extension activates. Repositories previously added to VS Code Source Control are restored from workspace state when their SAP connection is available. Only the SAP connection ID, repository key, and optional user name are stored; passwords are never persisted.

### Unlink a repository

Click the **Unlink** icon next to the repository to remove the connection without deleting any code.

## Tips

- Use **Pull** to sync a fresh system with an existing codebase stored in Git.
- The abapGit panel respects the active SAP connection — switch connections in the ABAP FS panel first if you work with multiple systems.

# ABAP Revision History

Every time an ABAP object is activated, SAP stores a version snapshot — the same history you see in SE80 via **Utilities → Versions**. This extension surfaces that history in **VS Code's built-in Source Control view**, with a side-by-side diff editor.

## Opening Revision History

Revisions appear in the standard **Source Control view** (`Ctrl+Shift+G`), under a provider named `ABAP <connId>` (one per connected system).

There are four ways objects show up there:

1. **Automatic — Recent group.** Open any ABAP object in the editor. It's added to the **Recent** group of its connection's SCM provider, along with a diff decoration against the previous activated version.
2. **Whole transport.** In the **Transports** panel (ABAP FS activity bar), right-click a transport → **Add transport to source control**. Every object in that transport is added as its own SCM group.
3. **Object Property View.** ABAP FS activity bar → **Object Property** panel → **Revision history** section lists every stored version for the currently open object.
4. **Ask Copilot.** > "Show version history for ZCL_MY_CLASS" or ask to compare any two versions — uses the `abapfs_get_version_history` tool (see below).

## Comparing Versions

### From the Source Control view

Click a resource in an `ABAP <connId>` group to open the default diff (current active version vs. previous revision), or use the inline icons on the row:

| Command | What it does |
|---|---|
| `Open diff with revision` | Side-by-side diff, active vs. previous revision |
| `Open diff normalized` | Same diff with formatting/comment differences stripped (SE80-style normalized compare) |
| `Open current version` | Just opens the current source, no diff |

Inline group actions:

- **Filter unchanged** — hides objects with no differences.
- **Clear** — empties the group.

### Stepping through revisions in the diff editor

While a revision diff is open, the editor toolbar exposes:

| Command | Scope |
|---|---|
| `Previous revision (left pane)` / `Next revision (left pane)` | Move the left (older) side back or forward in history |
| `Previous revision (right pane)` / `Next revision (right pane)` | Move the right (newer) side back or forward in history |
| `Toggle code normalization` | Strip formatting/comment differences on the fly |

### From the Object Property View

In the **Revision history** section, tick the checkbox next to any two versions to open a diff between exactly those two.

## Restoring an Old Version

There's no one-click restore. Open the diff to the version you want, copy the content from the pane holding the old version into the editor of the current active source, then save and activate as normal.

## vs. SE80 Version Management

| SE80 (Utilities → Versions) | This Extension |
|---|---|
| Opens in SAP GUI | Standard VS Code Source Control + diff editor |
| Text-based diff | Syntax-highlighted side-by-side diff |
| Normalized compare available | `Toggle code normalization` in diff toolbar |
| Manual copy to restore | Copy from diff pane |

## Using Copilot for Version History

The `abapfs_get_version_history` tool supports three actions. Version numbers are **1-based**, where **1 = most recent**.

| Action | What it does |
|---|---|
| `list_versions` | Lists all versions with date, author, and transport |
| `get_version_source` | Returns full source code at a specific version number |
| `compare_versions` | Shows added/removed lines between two version numbers |

**Example questions:**

- "Show version history for ZCL_MY_CLASS"
- "Who last changed ZCL_MY_CLASS and when?"
- "Get the code from version 2 of ZCL_MY_CLASS"
- "Compare version 1 and version 3 of ZTEST_PROGRAM"
- "What changed between the last two versions of ZTEST_PROGRAM?"

# Blame Gutter

Shows who last changed each line of an ABAP file — author, date, and transport number — displayed inline in the editor, similar to GitLens for Git repositories.

## Activating Blame

With an ABAP file open, use any of:

| Method | Action |
|--------|--------|
| Keyboard | **Ctrl+Alt+B** (toggles on/off) |
| Editor title bar | Click the blame icon ($(git-commit)) |
| Command Palette | `ABAP FS: Show Blame` |

> Blame is per-file — it can be active on one file while other files show no annotations.

## Reading the Annotations

Each annotated line shows: `AUTHOR · DATE · TRANSPORT — Transport description`

Example: `JSMITH · Jan 15, 2026 · KD1K900123 — S 8000005926: Fix pricing logic`

- **Color-coded left border** — each author gets a distinct color for quick visual grouping
- **`│` continuation marker** — consecutive lines from the same author/transport are grouped
- **All annotations are column-aligned** — regardless of line length
- **Hover over an annotation** for full date and transport details

## Render Modes

Control the layout with the `abapfs.blame.renderMode` setting:

| Value | Layout |
|-------|--------|
| `classic` | Blame text appears inline after each line of code |
| `gitlens` | Blame moves into a fixed lane to the left of the code |

Change via **File > Preferences > Settings**, search for `abapfs blame`.

## Requirements

- Object must have SAP version history — objects in `$TMP` with no transports have no versions
- File must be saved (no unsaved changes); blame auto-hides when you start editing
- ABAP files only (`.abap`)

## Performance Notes

- **Cached** — re-opening blame on the same file is instant
- **Cache clears on save** — ensures fresh results after transport releases
- **Progress notification** shown while fetching; click **Cancel** to abort

## How It Works

Blame walks backward through SAP version history (same algorithm as `git blame`):

1. Fetches all versions of the object from SAP (in parallel batches)
2. Diffs each consecutive pair, newest-to-oldest
3. Lines added/changed in a newer version → attributed to that version's author
4. Unchanged lines → checked against the next older version
5. Lines still unattributed after all versions → attributed to the oldest version

# Run Unit Tests

Run ABAP unit tests directly from VS Code — no need to open SE80 or ADT.

## How to Run Tests

**Option 1 — VS Code Testing panel (recommended)**

1. Click the **beaker icon** in the Activity Bar (left sidebar) to open the Testing view.
2. Browse to your class or program in the test tree.
3. Click the **Run** (▶) button next to any test class or individual method.

**Option 2 — Command Palette**

1. Press `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (macOS).
2. Type `ABAP FS: Run ABAP Unit Tests` and press `Enter`.

**Option 3 — Ask Copilot**

> "Run unit tests for ZCL_MY_CLASS"  
> "Run tests and fix any failures"  
> "Check if ZCL_PRICING tests pass"

## Results

Results appear in the **VS Code Testing panel** with:

| Info | Detail |
|---|---|
| Pass/Fail | Green ✓ / Red ✗ per test method |
| Test counts | Total, passed, failed |
| Execution time | Per method and total |
| Coverage | Test coverage percentage (when available) |

Failed tests show the error message inline — click a failure to jump to the relevant line.

## Compared to SE80 / ADT

| | SE80 / ADT | VS Code (ABAP FS) |
|---|---|---|
| Run tests | Menu → Unit Test | Beaker icon or `Ctrl+Shift+P` |
| See results | Dialog / tab | Native Testing panel |
| Copilot analysis | No | Yes — Copilot can explain failures and suggest fixes |
| Jump to failure | Manual | Click failure to navigate |

## Requirements

- The target object must contain ABAP unit test classes (`FOR TESTING`).
- You must be connected to the SAP system in VS Code.

# Create Test Classes

Add an ABAP unit test include to an existing class — the extension creates the skeleton and opens it in the editor.

## Requirements

- The target object must be a class (`*.clas.abap`)
- The class must already exist on the SAP system

## How to Create a Test Include

**Option 1 — Context menu**

Right-click the class file in the Explorer → **Create test class include**

**Option 2 — Command Palette**

1. Press `Ctrl+Shift+P`
2. Type `ABAP FS: Create test class include`
3. Press `Enter`

**Option 3 — Ask Copilot**

Open the Copilot chat and ask:

- *"Create test class for ZCL_MY_CLASS"*
- *"Add unit tests to ZCL_PRICING"*
- *"Set up testing for this class"*

## What Gets Created

- A test include linked to the main class
- A skeleton test class with `FOR TESTING` and `RISK LEVEL HARMLESS`
- The new include opens automatically in the editor

## Next Steps

After the include is created, add your test methods and run them with the [Run Unit Tests](#run-unit-tests) command.

# Test Documentation Generator

Generate a professional Word document from test screenshots — organized by scenario, with descriptions and a custom title. Useful for Playwright test reports, manual QA evidence, and sign-off documentation.

## How to Use

Open the Copilot Chat panel (`Ctrl+Alt+I`) and describe your scenarios with the full paths to your screenshots:

```
Create test documentation with these screenshots:

Scenario 1: Login Happy Path

- C:\tests\login1.png - Login page displayed
- C:\tests\login2.png - Successful login confirmed

Scenario 2: Error Handling

- C:\tests\error1.png - Invalid credentials message shown
```

Copilot calls the generator and saves a `.docx` file to your workspace.

## What the Document Contains

| Element | Details |
|---|---|
| Title | Custom report title (defaults to "Test Documentation Report") |
| Date | Test date in DD-MM-YYYY format (defaults to today) |
| Scenarios | Each scenario gets its own section with a name and description |
| Screenshots | Embedded images with per-screenshot captions |

## Tips

- Use **absolute paths** for screenshots (e.g. `C:\tests\...`), not relative paths
- You can include as many scenarios and screenshots per scenario as needed
- Specify a custom title or date in your prompt if the defaults don't fit: *"Use title 'Regression Test April' and date 30-04-2026"*

# SAP Testing

SAP Testing turns Copilot into an SAP test engineer. Point it at an ABAP report or transaction and it reads the code, explores the screens in a real browser, designs a test plan, works out what data each test needs, writes automated tests that drive SAP WebGUI, runs them, and hands you a Word evidence report.

You don't write Playwright code, you don't install Node or npm, and you don't open a terminal. You talk to Copilot in chat and review what it produces.

!!! info "GitHub Copilot in VS Code only"
    SAP Testing is built on VS Code chat skills and agents. It is **not** available through the [MCP Server](#mcp-server-for-external-ai-tools) — so Cursor, Claude Code, Claude Desktop, and other MCP clients cannot use it yet. The rest of ABAP FS still works with those clients.

!!! warning "SAP connection required"
    A connected SAP system is required before SAP Testing skills, agents, and operational tools appear in Copilot. Configuring a testing folder alone is not enough; connect with **ABAP FS: Connect to an SAP system** first.

## What you get

| | |
|---|---|
| **A reviewed test plan** | One Markdown file per test case, plus a printable `_index.docx` case list you can hand to a business owner |
| **Automated tests** | Playwright specs that drive SAP WebGUI — no login code, no hardcoded material numbers |
| **Per-landscape test data** | The same test runs on DEV, QAS, and PRD; the data is resolved separately for each |
| **Evidence** | A Word report per program and system: pass/fail summary, every step with a screenshot, and the database checks that prove SAP really did what it said |

## Quick checks and user-directed scope

The seven-phase workflow is the default for building a comprehensive suite, not a prerequisite for every testing request. A valid configured test folder is always required: it gates the entire testing feature, including its skills and agents. You control the testing scope, not that prerequisite. For example:

> Just sanity-test this report: open it, execute it with the agreed inputs, and check it doesn't dump. Don't build a regression suite or a Word report.

Copilot can perform that smoke check directly, using the framework as technical guidance without requiring analysis documents, reviewer approvals, or the other suite artifacts. If the bundled runner is needed, it still needs a minimal executable spec and any inputs that spec actually consumes. Copilot should acknowledge the narrower scope once, not ask you to waive every phase individually. The same applies to testing one specific piece of report logic. User-supplied or verified values may be placed directly in that spec without separate data files; reusable suites still use the per-system data model by default. Screenshots stay enabled, including for smoke checks, unless you explicitly say they are not needed.

Workflow overrides never waive safety, authorization, security, or truthful reporting. Executing a report can change real SAP data; a smoke request is not blanket permission for consequential writes. Results must state what was actually observed and what was not checked: an execution without an observed dump does not prove business correctness or regression coverage.

## Why it's built this way

A test that passes for the wrong reason is worse than no test. So the framework deliberately slows Copilot down: work is split into seven phases, each producing artifacts on disk, and three of them are checked by an independent reviewer agent before the work is allowed to continue. By default, the index and runner tools require workflow certifications and the runner checks SE16N proof. An explicit user-directed workflow exception can waive those checks; it must not be represented as completed review or verification.

The other consequence is that **every phase can run in its own chat**. The artifacts on disk are the handoff, not the conversation, so you can analyse a program today and design cases next week without losing anything.

## What to expect

Set your expectations before you start, because this is not a push-button that turns a program into a finished test suite.

ABAP is rarely simple. Even a modest report carries years of validations, defaults, enhancements, and special cases, and a lot of that logic is only obvious to someone who knows the business. Copilot reads the code carefully and the reviewer agents catch a great deal, but they will still miss things, misread intent occasionally, and get stuck on screens that need your knowledge.

What the framework genuinely gives you is a **fast, thorough first pass with a rigorous process around it** — the enumeration work nobody enjoys, done exhaustively, with the evidence to check it. What it needs from you is review at the checkpoints, especially the test plan in phase 3, and honest answers when it asks a question.

Treat the output as a draft by a capable new team member who has read all the code but has never run the business. Reviewed properly it saves an enormous amount of time. Accepted blindly it produces tests that look convincing and prove very little.

SAP Testing is also a new feature and still maturing. If something doesn't work or the automation can't drive a control, that's worth reporting rather than working around.

## Prerequisites

Before you start you need:

- **ABAP FS installed and connected** to your SAP system — see [Installation](#installation-steps). The connection must have both a `url` and a `client`.
- **GitHub Copilot** in Agent mode, on VS Code 1.105 or newer.
- **SAP WebGUI enabled** on the target system. Everything runs through the browser-based GUI; paths that only work in SAP GUI for Windows (Excel/OLE uploads, native file dialogs) can't be automated here and Copilot will mark them as such.
- **Microsoft Edge** installed. It is detected automatically; set `abapfs.testing.edgePath` if you keep it somewhere unusual or want to use another Chromium browser.
- **A system that is safe to test on.** Tests click real buttons in a real SAP system.

You do **not** need Node.js, npm, Playwright, or a browser download — the extension bundles the test runner and uses your installed Edge.

## Where to start

1. [Getting Started](#getting-started-with-sap-testing) — enable the feature and run your first analysis in about five minutes.
2. [The Testing Workflow](#the-testing-workflow) — the seven phases, what you review at each one.
3. [Skills](#sap-testing-skills), [Subagents](#sap-testing-subagents), [Tools](#sap-testing-tools) — what's inside the framework.
4. [Troubleshooting](#sap-testing-troubleshooting) — when something goes wrong.

For internals — folder layout, the runtime API, quality gates, the data-resolution model — see the [Technical Reference](#sap-testing-technical-reference).

# Getting Started with SAP Testing

Five steps. You only do steps 1–4 once.

## Step 1 — Create an empty folder

Create a folder anywhere on your machine to hold your test artifacts, for example:

```
C:\sap-tests
```

This is a normal folder you own. Everything Copilot produces — test cases, scripts, results, evidence reports — goes here, and you can put it under Git if you want to share the suite with your team.

## Step 2 — Enable the feature

`Ctrl+Shift+P` → **ABAP FS: Enable SAP UI Testing Features** → pick the folder you just created.

Choosing the folder configures the local testing workspace, but it does not by itself make SAP Testing visible in Copilot. At least one SAP system must also be connected. Once both prerequisites are met, the testing skills, subagents, and operational tools can appear; testing agents still require model configuration.

ABAP FS also drops a few of its own files into the folder at this point. Leave them alone — see [About the files ABAP FS creates](#about-the-files-abap-fs-creates) below for what they are and why they matter.

## Step 3 — Add the folder to your workspace

After you pick the folder, VS Code shows a notification with an **Add to Workspace** button. Click it.

**This step matters** for two reasons:

- **Fewer interruptions.** Copilot can edit files outside the workspace, but VS Code asks you to approve every one of those edits. A single phase writes a lot of files, so you'd spend the session clicking Approve.
- **Working error detection.** The `tsconfig.json` ABAP FS puts in the test folder only takes effect when the folder is open in the workspace. That's what gives real IntelliSense and red squiggles while Copilot writes test scripts — which means Copilot catches its own mistakes as it writes instead of at run time.

You can also do it later with **File → Add Folder to Workspace**.

## Step 4 — Choose models for the subagents

`Ctrl+Shift+P` → **ABAP FS: Set Models for Subagents**.

A panel opens with General agents and Testing agents in separate collapsible sections. Pick a model for each testing agent and save. Testing agents are configured as one group when the testing folder is ready. Model changes take effect without a VS Code reload.

You can also ask Copilot to do this: ask it to call `abapfs_manage_subagents`, inspect `get_status` and `list_models`, and then configure all nine testing agents with the exact model names returned.

**Do this even though the framework ships with defaults.** The defaults name specific models that may not exist in your Copilot subscription, and an agent whose model isn't available falls back to whatever your main chat is using — usually a premium model doing work that a cheap one handles fine, which gets expensive quickly across a long analysis.

The rough shape of a good configuration: small fast models for the mechanical workers (Code Grep, Source Download, Data Scout), and stronger models — ideally from a *different* family than your main chat model — for the three reviewers, since their whole job is to catch mistakes the main agent made. See [Subagents](#sap-testing-subagents) for the full list.

If a model you picked later disappears from Copilot, ABAP FS tells you at startup and offers a **Configure Models** button.

## Step 5 — Start testing

Open Copilot Chat in **Agent mode** and type:

```
/sap-testing analyze report Z_MY_REPORT on DEV-100
```

`/sap-testing` is the only skill you need to remember. It's the entry point — it tells Copilot how the whole framework fits together and which of the other skills to load for whatever you asked for. Give it the ABAP object you want to test and the connection ID of the SAP system to use.

From there Copilot takes over: it downloads the source, reads it, and produces the first set of artifacts in your test folder. When it finishes a phase it tells you exactly what to say next, usually something like *"start a new chat and say: Explore the UI for Z_MY_REPORT on DEV-100"*.

You can follow that suggestion or just carry on in the same chat — both work. See [The Testing Workflow](#the-testing-workflow) for what happens in each phase and the trade-off between the two.

## About the files ABAP FS creates

Alongside your test artifacts you'll see a few files that ABAP FS manages itself — `tsconfig.json`, `package.json`, a `node_modules` folder, and (if you have the Playwright extension) `playwright.config.mjs` and `.sap-active-system`.

**Don't edit or delete them.** They're what gives Copilot real error-checking while it writes test scripts, and what lets the tests run without you installing anything. They point at the extension's own install path, so ABAP FS rewrites them on every startup and after every update — any change you make is overwritten. They're added to `.gitignore` automatically because they're specific to your machine.

If they do get deleted, nothing is lost: reload VS Code and ABAP FS recreates them.

## Optional: the Playwright sidebar

If you install Microsoft's **Playwright Test for VSCode** extension, you get the Test Explorer sidebar for browsing and running specs by hand, plus the trace viewer for debugging failures. ABAP FS adds the extra scaffolding that makes the sidebar work, and removes it again if you uninstall the extension.

It's genuinely optional — Copilot runs tests through ABAP FS's own tool either way, and that tool is given the target system as part of every run.

The sidebar has no way to pass that, so it has to be told in advance. That's what the **`SAP: <system>`** item in the status bar is for: it shows which SAP system the sidebar will run against, and clicking it (or running **ABAP FS: Select System for Playwright Sidebar**) lets you change it. Set it before running anything from the sidebar, or your tests will go to the wrong system.

The status bar item appears only while the Playwright extension is installed. If you never use the sidebar, you'll never see it and you can ignore this entirely.

# The Testing Workflow

Building a test suite runs in seven phases. Each one produces a specific set of files in your test folder and hands off to the next.

You don't have to memorise any of this. Start with `/sap-testing`, and at the end of every phase Copilot tells you exactly what to say to start the next one. This page is here so you know what you're looking at and what's worth reviewing.

| Phase | What Copilot does | What you get |
|---|---|---|
| 1. Analyze | Downloads and reads the ABAP source | `_flow.md`, `_units.md`, `_findings.md` |
| 2. Explore | Opens the transaction in a browser and maps the screens | `_screens.md` |
| 3. Design | Writes the test plan | `TC-001.md`… plus `_index.md` and `_index.docx` |
| 4. Define data | Specifies what data each case needs | `TC-001.data.md`… |
| 5. Prepare data | Finds real values in your SAP system | `data.json` per case, per system |
| 6. Build scripts | Converts each case into an automated test | `TC-001.spec.ts`… |
| 7. Run | Executes the tests and verifies the results | Screenshots, checks, and an evidence report |

## One chat or many — your call

Every phase reads what it needs from the files on disk, so a fresh chat loses nothing. Copilot ends each phase by suggesting a new chat and giving you the exact sentence to start it with, but that's a suggestion, not a requirement — carrying straight on in the same conversation works too.

The trade-off:

- **A new chat per phase** keeps the model's context small and focused, which usually means sharper work on long analyses. You review each phase's output as a natural checkpoint.
- **One continuous chat** is simpler and keeps the thread of your own decisions and asides, which can be handy on a small program. The risk is that a conversation carrying several phases of history gets sloppier as it fills up.

Rule of thumb: a short report is fine in one chat; a large program with dozens of cases is better split.

## Phase 1 — Analyze the code

Copilot resolves your transaction or report to its real executable object, downloads the complete source including every include, reads all of it, and writes down what it found: how the program flows, what every routine reads and writes, and a full list of every validation, message, branch, and authorization check.

The key output is `_findings.md`, which ends with a **target minimum** — the number of test cases this program honestly needs. That number drives the rest of the workflow.

**Worth your attention:** if you're testing a standard SAP transaction (ME21N, VA01, MIGO…), Copilot will suggest capturing an [ANST trace](#finding-enhancements-with-anst) first. Static analysis under-reports enhancements on standard code, so it's worth doing.

## Phase 2 — Explore the screens

Copilot opens the transaction in a real browser and walks through it, recording every field, button, checkbox, and dialog by the exact label the automation will need — plus each control's starting state.

This has to be done by looking, not by reading the ABAP source, because the labels a browser exposes are not the same as the field names in the code. A reviewer agent checks specifically for that mistake.

**Worth your attention:**

- Copilot will not click anything destructive without asking. If the program has a *Test Run* vs *Update* switch, it selects the test side first. If there's no test mode and the program writes data, it stops and asks you.
- If it hits a control it can't drive, it will ask you either for sample data or for a [recording](#recording-a-webgui-flow). Answering is much better than letting it guess.

## Phase 3 — Design the test cases

Copilot turns the findings and the screen map into one file per test case, each with the full selection-screen state, the steps, the expected result, and — importantly — how the case will be **proven** afterwards in the database, not just on screen.

An independent reviewer agent then reads the actual source again and challenges the plan: cases that were merged when they should be separate, categories that were quietly skipped, state-changing cases with no verification. Copilot fixes what it finds and re-reviews until it passes.

**Worth your attention:** you get `_index.docx`, a printable, bordered case list. This is the document to review yourself, or send to the business owner, before anyone writes a line of automation. Copilot will also ask which cases to prioritise.

## Phase 4 — Define the test data

For every case that needs data, Copilot writes a small spec describing the *shape* of what's needed — "a material of type FERT with a plant assignment" — rather than a specific number. That's what lets the same test run on a different landscape later.

Upload files are described here too, and Copilot matches the file format to what the program actually parses.

## Phase 5 — Prepare the data

Now Copilot finds real values in the SAP system you named, by querying it. It shows you everything it found in one table and **waits for your approval** before saving anything.

Approved values are cached per system, so DEV, QAS, and PRD each get their own set and changing one never affects another.

**Worth your attention:** if a query returns nothing, Copilot stops and tells you rather than inventing a value. If a test needs a record that only the program itself can create, it asks permission before running that setup — it's a real write to your system.

## Phase 6 — Build the scripts

Each approved case becomes one automated test. The scripts are written against a bundled SAP runtime, so they read like SAP steps rather than browser code:

```typescript
await sap.openTx("Z_MY_TCODE");
await sap.setField("Material", data.sample_material);
await sap.execute();
await sap.expectAlert(/completed/i);
```

No login code (the runner signs in for you), no hardcoded business data, no manual waits.

## Phase 7 — Run and verify

Copilot checks your data is ready, runs the tests, and then does the part that matters most: it runs the database checks each case declared, because a green screen doesn't prove SAP actually stored the right thing. A case whose UI passed but whose database check failed is reported as a **failure**.

Checks a machine can't do — an application-server file, an XML payload, an email actually arriving — are recorded as *pending* with instructions for you, and stay visible in the report until you confirm them.

Finally you get `<PROGRAM>-<SYSTEM>-report.docx`: a title page with the pass/fail summary, a colour-coded results table, and one section per case with every step, timestamp, and screenshot.

**Worth your attention:** Copilot reports three outcomes, not two. **Blocked** means the test never reached SAP because its data wasn't ready — that's a data problem, not a bug. Don't read it as a failure.

## The one loop

Occasionally a test needs a record that only *another* test can create. That setup script doesn't exist until phase 6, so phase 5 flags the requirement as deferred and you run it a second time after the scripts are built:

**4 → 5 → 6 → 5 → 7**

This is expected, not rework. Copilot names the deferred items in its handoff so the next chat knows a second data pass is owed.

## Running again later

Once a suite exists you don't repeat all seven phases. To run against another system, do phase 5 for that connection and then phase 7. To re-run the same tests after a code change, just phase 7.

# SAP Testing Skills

Skills are instruction sets that Copilot loads when it needs them. SAP Testing adds twelve, and they appear in chat only after you [enable the feature](#getting-started-with-sap-testing) and connect at least one SAP system.

## The only one you need to know

```
/sap-testing
```

This is the entry point. It explains the whole framework to Copilot — the phases, the tools, the subagents, the rules — so Copilot works out which of the other skills to load for whatever you asked. You never have to choose.

Type `/` in the chat box to see every skill as a slash command if you want to invoke one directly, but for normal work `/sap-testing` plus a plain-English request is all it takes.

## Phase skills

One per phase of the [workflow](#the-testing-workflow). Copilot loads these automatically, and each is written to work standalone so a fresh chat can pick up from the files on disk.

| Skill | Phase | What it covers |
|---|---|---|
| `analyze-and-plan` | 1 | Downloading and reading the ABAP source, then writing down the program's flow, its routines' inputs and outputs, and every validation, message, branch, and authorization check it contains |
| `explore-ui` | 2 | Driving the live WebGUI in a browser and mapping every control by the label the automation will use, including the safety rules for anything destructive |
| `design-cases` | 3 | Turning the analysis into individual test cases with a full screen state, expected results, and the database checks that prove the case |
| `define-data` | 4 | Specifying what data each case needs as a reusable shape rather than fixed values, including upload file formats |
| `prepare-data` | 5 | Resolving those specs into real values from a specific SAP system, with your approval, and caching them per landscape |
| `build-scripts` | 6 | Converting each test case into an automated script, one to one, using only the bundled runtime |
| `run-scripts` | 7 | Running the tests, performing the post-run verification, building the evidence report, and diagnosing failures |

## Supporting skills

Loaded as needed alongside the phase skills.

| Skill | What it's for |
|---|---|
| `sap-webgui` | How SAP WebGUI actually renders — iframes, accessible names, selection screens, tab strips, editable grids, popups, and which locators are stable. This is what keeps the automation from breaking on the next screen refresh |
| `sap-webgui-recording` | When and how to ask you to [record a flow](#recording-a-webgui-flow) that Copilot can't explore on its own, and how to safely turn that recording into evidence |
| `helpers-reference` | The bundled test runtime's API — what each method does and what to do when a capability genuinely isn't there |
| `anst-guide` | Walking you through capturing an [ANST enhancement trace](#finding-enhancements-with-anst) for a standard SAP transaction |

# SAP Testing Subagents

Copilot hands specific jobs to specialised subagents instead of doing everything itself. Each one starts with a clean context, does one job, and reports back once.

Two reasons this matters to you: **large enumerations stay complete** (a subagent counting 200 branches doesn't get lazy near the end the way a main chat running low on context does), and **cost** — mechanical work runs on cheap models while only the reviewers use expensive ones.

!!! note "One unified ABAP FS subagent system"
    These nine testing agents share the unified registry with the [14 general ABAP agents](#ai-subagents-for-optimized-abap-development). They ship with the extension and use the same user-level model settings. Testing availability is controlled as one group by the valid SAP testing folder; you do not enable testing agents individually.

## The nine subagents

### Workers

| Subagent | What it does |
|---|---|
| **Source Download** | Finds every include a program pulls in, recursively, and downloads one complete source snapshot |
| **Code Grep** | Counts and lists every message, branch, and authorization check in that snapshot — mechanically, with real line numbers |
| **Enhancement Research** | Finds customer enhancements (BAdIs, enhancement points, user exits) running inside the standard code a custom program calls, and explains each well enough to test it |
| **ANST Enhancement Analyser** | Reads an [ANST export](#finding-enhancements-with-anst), classifies every entry, and researches the customer objects it found |
| **Data Scout** | Finds real values in a live SAP system that match a requirement — a valid material, an open purchase order, a plant with stock |
| **Task Helper** | A general-purpose helper for bounded, high-volume work the main agent doesn't want to spend its own context on |

### Reviewers

These are adversarial on purpose: their job is to catch what the main agent got wrong, and the work cannot proceed until they pass it.

| Subagent | What it checks |
|---|---|
| **Findings Reviewer** | Re-reads the ABAP source and challenges the phase 1 analysis — invented line numbers, missed messages or branches, wrong date formats, an understated case count |
| **Screens Reviewer** | Checks the screen map really describes the live browser UI and wasn't quietly derived from the ABAP source instead |
| **Test Plan Reviewer** | Reads the source again and challenges the test plan — missed cases, merged cases that should be separate, skipped categories, cases that change data but have no verification |

## Configuring models

`Ctrl+Shift+P` → **ABAP FS: Set Models for Subagents**

The panel lists General agents and Testing agents in separate collapsible sections, with a hint about the kind of model each needs and a dropdown of the Copilot models available to you. Pick models, save, and continue without reloading.

You can also ask Copilot to configure them through `abapfs_manage_subagents`: it should call `get_status`, then `list_models`, and configure all nine testing agents with exact model names from the model list.

Guidance that actually affects results:

- **Reviewers should be strong models from a different family than your main chat model.** A model reviewing its own family's work tends to agree with it. Independence is the point.
- **Workers should be small and fast.** Code Grep, Source Download, and Data Scout follow strict formats and use tools; they don't need reasoning power, and they run often.
- **Enhancement Research is the exception among workers** — it needs genuine reasoning, so give it something mid-tier rather than the cheapest option.

## Why you should configure this even though defaults exist

The bundled agent files name specific models. If those aren't in your Copilot subscription, the agent falls back to your main chat model — so a premium model ends up doing mechanical grep work, repeatedly, for the whole analysis.

Two things to know:

- **After an extension update**, ABAP FS re-applies your saved user-level choices automatically to the new packaged agent files.
- **If a model you chose disappears** from Copilot, you get an error notification at startup with a **Configure Models** button.

# SAP Testing Tools

These are the tools Copilot calls while working through the [workflow](#the-testing-workflow). You never invoke them yourself — they're listed here so you recognise the names when Copilot mentions one, and know what it just did.

They appear only when SAP Testing is [enabled](#getting-started-with-sap-testing), and they sit alongside the [regular ABAP FS tools](#abap-language-model-tools-ai-assistant-features) that Copilot uses for reading source and querying tables.

| Tool | What it does |
|---|---|
| `abapfs_get_test_folder` | Returns your configured test folder. Copilot calls this before touching anything, and warns you if the folder isn't open in your workspace |
| `abapfs_get_sap_webgui_url` | Builds a ready-to-open SAP WebGUI URL for a connection, already signed in, optionally landing on a specific transaction |
| `abapfs_build_test_index` | Validates every test case file and rebuilds the case list — `_index.md` and the printable `_index.docx`. Refuses to run until the test plan reviewer has passed the plan |
| `abapfs_build_test_index_docx` | Regenerates just the printable `_index.docx`, for when only the notes changed |
| `abapfs_split_test_cases` | Splits one bulk-authored file into individual test case files, validating each before writing |
| `abapfs_verify_test_data_usage` | Cross-checks a script against its case and data spec: data keys must match, and by default every table in `se16nTables` must have matching SE16N proof. Explicit scope can bypass that proof, not data dependencies |
| `abapfs_check_test_data` | Resolves managed sidecars on a system; optional `tcIds` limits checks to selected cases. Cases without sidecars are skipped, not certified; inline inputs are not validated |
| `abapfs_run_playwright_tests` | Replaces terminal `npx playwright test`. Runs exact `tcIds` or a whole program; independent cases may run across up to 5 runner processes, each with its own SAP session, while dependent/shared-state cases stay in ordered sequential batches. Failure stopping is per runner (default 3, cap 10), not invocation-wide. Start sequentially and reduce concurrency if browsers or SAP slow down. Returns per-call diagnostics and by default rejects incomplete SE16N proof |
| `abapfs_build_evidence_report` | Builds the aggregated Word evidence report for a program and system from all the run results |
| `abapfs_analyze_anst_enhancements` | Classifies an [ANST export](#finding-enhancements-with-anst) and writes a work list beside it |

## Two tools that push back

`abapfs_build_test_index` and `abapfs_run_playwright_tests` are deliberately gated: Copilot has to certify that the required review or readiness check actually happened before either will run. If Copilot tries to skip ahead, the tool rejects the call.

This is why you'll sometimes see Copilot go back and do something it seemed to have finished — the tool told it to. Details in the [Technical Reference](technical-reference.md#quality-gates).

For an explicit user-directed workflow exception, both tools accept `skipWorkflowValidation: true` with a nonblank `overrideReason` describing the user's request. The index tool then skips reviewer certification, source-snapshot validation, and SQL/mixed table-declaration requirements; omitted snapshots do not receive a new analysis certification. The runner skips prerequisite certification and SE16N workflow proof. `abapfs_verify_test_data_usage` accepts the same flags to skip SE16N proof while retaining data-key/resolver checks. Do not provide a false certification for skipped work. Authorization, target configuration, executable-resource checks, and case-format validation where applicable remain enforced. Tool output identifies the bypassed checks and the reason; it is not evidence that those checks passed.

## If Copilot says a tool is missing

VS Code doesn't always surface every tool to the model straight away, and `abapfs_run_playwright_tests` is the one that most often goes missing. Copilot is instructed to search for a tool by name before giving up, and to tell you rather than improvise — so if it reports a missing tool, that's a genuine report, not a mistake.

Starting a new chat usually clears it. What Copilot must never do is substitute a terminal command; there is no `npx playwright test` route here.

# Recording a WebGUI Flow

Sometimes Copilot hits a screen it can't work out on its own — a control with no readable label, a sequence that depends on how your system is personalised, or a step that needs business judgement. When that happens it asks you to record the flow instead of guessing.

This is an escape hatch, not part of the normal workflow. Copilot should explore on its own first, and it's told not to ask you to record ordinary screens just to save itself effort.

## How to record

`Ctrl+Shift+P` → **ABAP FS: Record SAP WebGUI Flow**

1. Pick the SAP system when prompted. The command signs the browser in for you, so you start on the transaction rather than a logon screen.
2. Give the recording a short descriptive name, like `me21n-edit-po-item`. Existing recordings are never overwritten.
3. Microsoft Edge opens with the Playwright recorder attached. Perform the flow.
4. Close the recorder when you're done. The file opens in your editor automatically.

The result is saved to `recordings/<name>.recording.ts` in your test folder.

## Recording well

- **Record the smallest useful path.** One grid edit or one dialog is usually enough. Copilot should have told you exactly which interaction it needs.
- **Start from a fresh transaction, in English.** Accessible names are language-specific.
- **Avoid exploratory clicking.** Every click becomes generated code and adds noise for Copilot to filter out.
- **Use safe test data.** Never type passwords, secrets, or production personal data — it ends up in the file.
- **Stop before the destructive action** — Save, Post, Release, Delete, Approve — unless Copilot specifically asked for it. If it did, it should have told you so explicitly, and you should be on a system where changing data is fine.

When you're done, tell Copilot the path and describe what you were doing and anything ambiguous you noticed.

## What happens to it

A recording is **reference evidence, not a test**. Copilot reads it to understand the interaction order and the real control names, then writes those verified observations into the screen map and continues the phase it was in. It never runs the recording, never copies it into your test scripts, and never trusts the raw generated selectors — recorder output is full of session-specific IDs and positions that break on the next screen refresh.

Once the resulting test passes its first run, the recording has done its job and Copilot will offer to delete it.

# Finding Enhancements with ANST

When you test a **standard SAP transaction** — ME21N, VA01, MIGO, MM43 — the code that actually breaks in your system is usually not SAP's. It's your enhancements: BAdI implementations, enhancement points, classic user exits. Reading the call chain statically under-reports them badly, because enhancements are called indirectly and nest several levels deep.

Transaction **ANST** (Automated Note Search and Customer Code Detection Tool) solves this by tracing what actually executes at runtime. Copilot will suggest it during analysis whenever your target is a standard transaction.

This only applies to standard SAP objects. For a custom Z or Y program, Copilot uses static enhancement research instead and no trace is needed.

## Capturing the trace

You do this part in SAP; Copilot walks you through it and consumes the result.

1. Open transaction **ANST**.
2. Select **Transaction** (or **Program** for a report) and enter your target. A description helps you find the trace later.
3. Click **Execute**. Your transaction opens inside the trace session.
4. **Run through the transaction properly.** Complete at least one full flow — for ME21N, fill everything in and actually save the purchase order. Each variation you exercise (different document types, account assignments) may fire different enhancements, so a few passes are better than one.
5. Press **Back** (F3) to return to ANST. You'll see a tree of the application components touched.
6. Click **Select All**, then **Customer Code**.
7. Export the results **as xlsx** — not CSV, not text.

Save it under your test folder, in `tests/<PROGRAM>/sources/anst/`, and give Copilot the full path.

The trace is only as good as the flows you exercised. A trace where you opened the transaction and pressed Back finds almost nothing.

## What Copilot does with it

It classifies every row in the export — genuine customer objects, user exits, potential includes, standard SAP code — writes the classified work list beside your spreadsheet, and then researches each customer object to understand what it actually does. Those findings feed straight into the test plan, so your enhancements get their own test cases rather than being invisible.

If you already have an ANST export from an earlier session, skip the collection steps and just give Copilot the path.

# SAP Testing Troubleshooting

## Setup

### The SAP Testing skills and commands don't appear

The feature is off. It switches on only when `abapfs.testing.folder` points at a folder that exists — run **ABAP FS: Enable SAP UI Testing Features**.

If it worked before and stopped, the folder was probably moved, renamed, or deleted. Point it at a folder that exists again.

### VS Code asks me to approve every file Copilot writes

The test folder isn't open in your workspace, so every edit counts as an out-of-workspace change and needs confirmation. **File → Add Folder to Workspace** and pick your test folder.

You'll also get no IntelliSense or error checking in the generated test scripts until you do, because the `tsconfig.json` in the test folder only applies to workspace folders. Copilot warns about this when it looks the folder up.

### The managed files keep coming back / my edits disappeared

That's intended. `tsconfig.json`, `package.json`, `node_modules`, `playwright.config.mjs`, and `.sap-active-system` are managed by ABAP FS and rewritten at startup and after every update, because they contain absolute paths into the extension's install directory. Don't edit them; if you delete them, reload VS Code and they come back.

### `ERROR: No abapfs.remote entry for "..."` or `has no "client" property`

The connection Copilot was given doesn't exist or is incomplete. SAP Testing needs both a `url` and a `client` on the connection to build the WebGUI URL — see [Connection Manager](#sap-connection-manager).

## Models

### "SAP testing subagent model configuration is invalid"

One of the models you chose is no longer offered by Copilot. Click **Configure Models** on the notification, or run **ABAP FS: Set Models for Subagents**, and pick replacements. Testing models are one all-or-nothing group when the testing folder is ready.

### "No language models are currently available"

Copilot hadn't finished starting up when the panel loaded. Use **Refresh** in the panel.

## Running tests

### The test fails on a SAP logon screen

Auto-login didn't produce a session. Two normal causes: the connection has `webGuiAutoLogin` turned off, or the system doesn't issue reentrance tickets.

Check the **ABAP FS** output channel at Debug level and look for `[sso]` lines — they name the cause directly, and distinguish an authentication problem from a test problem. Never work around this by putting credentials in a test script; Copilot is instructed to refuse.

### Tests time out when several scripts run together

Parallel runs open separate browsers and SAP sessions. Your computer may run out of CPU or memory, or SAP may respond more slowly under the added load. Ask Copilot to inspect the returned report/log/trace folder, reduce concurrency, and rerun only the affected cases sequentially once other runs finish. A timeout under load is not, by itself, proof of an application defect; keep both run outcomes in the report.

Start with sequential execution. If independent cases pass reliably, try two concurrent runners before increasing further. Other active chats, browser sessions, and tool calls count toward the real load. Do not run the same case on the same system concurrently: its evidence/cache folders are shared.

### A Multiple Logon dialog stops the run

ABAP FS will not terminate your other SAP sessions. Use fewer concurrent runners or resolve the system's multiple-logon policy with your administrator. Do not choose an option that ends another person's or another test's session.

### An intentional validation-error test fails before checking its message

SAP error statuses fail ordinary interactions immediately. Negative validation tests use the runtime's one-action `expectBusinessError` assertion with the expected message. Missing or different messages, dumps, and session loss still fail; ignoring an exception is not a passing negative test.

### Cases come back BLOCKED instead of passed or failed

Blocked means the test never reached SAP because its data wasn't ready. It's a data problem, not a bug in the program.

Run phase 5 again for that system (`prepare-data`) and re-run. Copilot separates blocked from failed in its report for exactly this reason — six blocked cases and six failures mean very different things.

### A test passed on screen but is reported as failed

That's the framework working. The screen said success but the database check that case declared came back wrong, which usually means a real defect: SAP reported success without persisting the right data. Investigate before dismissing it.

### Microsoft Edge was not found

Set `abapfs.testing.edgePath` to your browser executable, or install Edge. Recording needs it; test runs strongly prefer it.

### An ABAP FS tool returns HTTP 401, 403, or 5xx

ABAP FS can't reach the SAP system — almost always an expired session. Check the connection and reload VS Code to re-establish it, then retry. This is not a permissions restriction to work around, and Copilot is told not to fall back to reading tables through the browser or to invent values.

### `_index.docx` couldn't be written

The file is open in Word. Close it and rebuild. If it can't get the lock, Copilot writes a timestamped copy instead and tells you both paths.

## Working with Copilot

### Copilot says a tool is missing

VS Code doesn't always surface every tool immediately, and `abapfs_run_playwright_tests` is the usual casualty. Starting a fresh chat normally fixes it. Copilot is instructed to tell you rather than fake a result or fall back to a terminal command — so treat the report as accurate.

### Copilot redid work that looked finished

A reviewer agent or a gated tool rejected it. The reviewers read the actual ABAP source and challenge the analysis or the test plan, and `abapfs_build_test_index` and `abapfs_run_playwright_tests` refuse to run until the required review or readiness check genuinely passed. This is the framework catching a gap — see [Quality gates](technical-reference.md#quality-gates).

### Copilot keeps asking instead of just doing it

By design. A control it can't drive, data it can't find, or an ambiguous screen is a stop-and-ask situation, because the alternative — a plausible guess — produces a test that looks finished and silently proves nothing. Give it the answer, a sample file, or a [recording](#recording-a-webgui-flow).

### Copilot won't click a button

Anything destructive — post, delete, release, approve, or Execute on a program in update mode — needs your explicit approval first. Confirm in chat, ideally after checking the system is safe to write in.

# SAP Testing Technical Reference

Internals for people who want them. None of this is needed for day-to-day use — see [Getting Started](#getting-started-with-sap-testing) and [The Testing Workflow](#the-testing-workflow) for that.

## Commands and settings

| Command | Purpose |
|---|---|
| **ABAP FS: Enable SAP UI Testing Features** | Pick the test folder. This is what switches the feature on |
| **ABAP FS: Open SAP UI Test Folder** | Reveal the test folder in your file manager |
| **ABAP FS: Set Models for Subagents** | Choose models for general and testing agents |
| **ABAP FS: Record SAP WebGUI Flow** | Record a reference flow in Edge |
| **ABAP FS: Select System for Playwright Sidebar** | Only for the optional Playwright extension — the sidebar can't ask which system to use |

| Setting | Scope | Purpose |
|---|---|---|
| `abapfs.testing.folder` | User | The test folder. Setting it enables the feature |
| `abapfs.testing.edgePath` | User | Browser executable override; empty means auto-detect Edge |
| `abapfs.subagents.models` | User | Model chosen per general and testing agent — written by the unified panel/tool |
| `abapfs.subagents.enabledAgents` | User | Per-general-agent visibility; testing agents are controlled by testing-folder readiness |
| `webGuiAutoLogin` | Per connection | Defaults to true. Turn off for systems behind a gateway that already authenticates you |

Everything testing-specific is gated behind the `abapfs:testingEnabled` context key, which is set only when `abapfs.testing.folder` resolves to a directory that exists. General agents use one context key per agent and are controlled by `abapfs.subagents.enabledAgents`. Skills, agents, and tools are contributed conditionally according to these states.

## Test folder layout

```
<TEST_FOLDER>/
├── tsconfig.json                    managed by ABAP FS
├── package.json                     managed by ABAP FS ("type": "module")
├── node_modules/@sap-testing/runtime  managed by ABAP FS
├── recordings/                      reference recordings, never runnable specs
├── .playwright-artifacts/           Playwright traces (kept on failure)
└── tests/
    └── <PROGRAM>/                   one folder per object under test
        ├── sources/<timestamp>/     downloaded ABAP source snapshot
        ├── sources/anst/            ANST exports, if any
        ├── test-cases/
        │     _flow.md  _units.md  _findings.md  _screens.md
        │     TC-001.md  TC-001.data.md  …
        │     _index.md  _index.docx
        ├── test-scripts/
        │     TC-001.spec.ts  …
        └── test-results/
              <CONNECTION-ID>/TC-001/   data.json, step-NN.png,
              │                          manifest.json, verification.json,
              │                          fixtures/, runs/<timestamp>/
              └── <PROGRAM>-<CONNECTION-ID>-report.docx
```

Two conventions that matter:

- **Everything for one program is siblings.** A case, its data spec, its script, and its results all live under `tests/<PROGRAM>/`.
- **The results folder is the connection ID in uppercase.** The framework uppercases it at run time, so a hand-written lowercase folder is silently not found on Linux and macOS, and only appears to work on Windows.

## Managed scaffolding

ABAP FS writes a small amount of infrastructure into the test folder and re-applies it on every activation, because the extension's install path changes with each version.

**Always:** a `tsconfig.json` that maps the module specifier `@sap-testing/runtime` to the extension's compiled runtime, a `package.json` marking the folder as an ES module, a link to that runtime under `node_modules`, and `.gitignore` entries for all of them. This is what gives the TypeScript language service real IntelliSense and type errors while Copilot writes a spec — checked against the actual runtime signatures rather than prose in a skill — and what lets the test runner resolve the runtime at execution time. The language-service half only applies while the test folder is open in your workspace; the runner half works either way.

The runtime ships as ESM only, so specs have to be ES modules too. Under `node16` module resolution a `.ts` file's format comes from the nearest `package.json`, which is why the scaffold writes one with `"type": "module"`. An explicit `"type": "commonjs"` you set yourself is left alone.

**Only while Microsoft's Playwright extension is installed:** a `playwright.config.mjs`, links to the bundled Playwright, a `.bin` launcher, and `.sap-active-system`. These exist purely so the Test Explorer sidebar can discover and run specs. They're removed again if you uninstall that extension. The `abapfs_run_playwright_tests` tool needs none of them — it passes its own config and sets the target system directly in the runner's environment.

The config is `.mjs` rather than `.js` so it stays an ES module no matter what the folder's `package.json` says. Playwright resolves `.js` ahead of `.mjs`, so a `playwright.config.js` left behind by an older ABAP FS version is deleted before the new one is written.

All of it is gitignored, because it hardcodes machine-specific absolute paths.

## Artifact fields

Each `TC-NNN.md` carries frontmatter that the index builder validates. The values that are checked against a fixed list:

**`category`** — `happy-path`, `boundary`, `invalid`, `mandatory`, `authorization`, `empty`, `large`, `idempotency`, `cross-tx`, `concurrency`, `background-artifact`, `discovered-control`. Phase 3 walks all twelve and any the program genuinely can't exhibit must be justified in writing, so nothing is silently dropped.

**`runnable`** — `runnable`, `manual`, `blocked-by-data`, `runnable-elsewhere`. The last one covers cases that need a different SAP user; a test run authenticates one session as the connection's own user and there's no way to switch mid-run, so negative-authorization cases must run against a separate connection.

**`verification`** — `sql`, `manual`, `mixed`, `none`. How the case is proven after the UI passes. `none` is only valid when the path can't have written anything.

**`dataRequired`** — `yes` or `no`, and it must agree with whether a `.data.md` exists. Both mismatches are errors.

`_index.md` is a mechanical projection of all that frontmatter and should never be hand-edited — the only section preserved across rebuilds is `## Notes` at the bottom.

One recurring trap: YAML frontmatter must be the literal first bytes of the file, not inside a code fence or under a heading. Misplaced frontmatter in a `.data.md` parses to zero requirements, so every data value silently resolves to undefined.

## The test data model

A `.data.md` declares requirements by shape, not value. Each has a `source`:

| Source | Resolved by |
|---|---|
| `sql` | Querying the target system during phase 5, with your approval |
| `static` | A fixed value written in the spec |
| `user` | Asking you |
| `generated` | Building an xlsx or CSV fixture from a declarative column/row spec |
| `seeded` | Running another test case's script once as an approved setup step, then reading the result back |

At run time each key resolves in this order:

1. Environment pin `TESTDATA_<TCID>_<SYSTEM>_<key>`, then `TESTDATA_<TCID>_<key>`
2. `generated` — rebuilt fresh on every run, never cached, so date fields can't go stale
3. The `data.json` cache for this connection
4. `static` values from the spec

Only `sql` and `seeded` values belong in `data.json`. Caching a `static` value shadows the spec so later edits to it do nothing; caching a `generated` one reintroduces the stale-fixture problem.

Fixtures support `{{other_key}}` substitution and relative date tokens (`today`, `+30d`, `-5d`) resolved against the current run time, so a fixture never carries an absolute date.

Keys that must differ from each other declare `distinctFrom` on both sides; `abapfs_check_test_data` fails the program if they resolve to the same value. Ordering with `take: first` is not a uniqueness guarantee, because a `SELECT` without `ORDER BY` has no defined row order.

## Quality gates

Three reviewer agents and two tool-level gates define the default comprehensive workflow. Explicit user-directed scope may override methodology requirements, but never safety, authorization, security, or truthful reporting.

**Reviewer agents** run at the end of phases 1, 2, and 3. Each reads the underlying evidence itself rather than trusting the main agent's summary, returns either a pass or an itemised gap list, and the phase does not hand off until every gap is fixed and it passes.

**Gated tools** require the calling agent to certify that a prerequisite genuinely happened, using an exact confirmation string:

| Tool | Requires |
|---|---|
| `abapfs_build_test_index` | Certification that the test plan reviewer already returned a pass |
| `abapfs_run_playwright_tests` | Certification that all upstream phase gates and data readiness were verified |

By default, both reject a missing or incorrect confirmation. A user-directed workflow exception is supported through `skipWorkflowValidation: true` and a nonblank `overrideReason`, instead of a false certification. This skips reviewer certification, source-snapshot validation, and SQL/mixed table-declaration requirements for the index tool, and prerequisite certification plus SE16N workflow proof for the runner. The data-usage tool also supports these flags to skip SE16N proof only; real data-key/resolver dependencies remain enforced. Indexes built with waived checks are labelled, without a new analysis certification. Execution/configuration and structural checks still apply. These are behavioural contracts, not cryptographic authorization: a reason records the user's requested scope, not proof of approval.

Each testing skill documents scope exceptions relevant to its subject. Each testing agent accepts optional `userIntent` from its caller: the user's goal, requested scope, and waived workflow requirements. Without an override, the full workflow remains the default. Scoped reviewer verdicts are not full-suite approvals.

For a smoke check or targeted logic test, user-supplied or verified values may live directly in the spec. Such a spec need not call `resolveTestData()` or have `.data.md`/`data.json` files. The sidecar/cache model remains the default for reusable, cross-system suites; if a spec calls the resolver, its actual data dependencies still apply.

`abapfs_check_test_data` accepts optional `tcIds` to isolate selected cases. Missing sidecars are reported as unmanaged/skipped, never as validated inline data; a missing sidecar directory yields zero managed cases rather than demanding suite artifacts.

`abapfs_build_test_index` also enforces structural rules: valid categories, matching case IDs, parseable frontmatter, and agreement between `dataRequired` and the presence of a `.data.md`. A missing `.data.md` for a case that needs one is a warning during phase 3 (specs come later) and must be zero by the end of phase 4.

## The runtime

Specs import from the fixed specifier `@sap-testing/runtime`, never a relative path. It exposes `SapSession` (the UI driver), `SapArtifacts` (application-server file and spool checks), `resolveTestData`, `buildFixture`, and some formatting helpers.

`SapSession` methods describe SAP mechanics rather than business concepts — `setField`, `setRange`, `check`, `selectRadio`, `clickButton`, `clickTab`, `setGridCell`, `pickFromValueHelp`, `execute`, `captureDownload`, plus assertions like `expectAlert`, `expectTitle`, `expectGridHasRow`. You can't add methods to it, which is what stops business logic leaking into the runtime.

UI helpers handle SAP processing waits, supported notification dialogs, runtime/session checks, and evidence screenshots. Unexpected SAP error statuses fail the action immediately. Expected business-validation errors are supported through a one-action `expectBusinessError` assertion; a missing or different error still fails, as do dumps and lost sessions. Normal success/information messages use `expectAlert`.

The popup guard dismisses only supported notices such as license, system-message, copyright, and data-privacy dialogs. Save confirmations remain for the test to handle deliberately. A Multiple Logon dialog fails safely: ABAP FS does not end your other sessions.

SAP controls may appear in the page or in an ITS frame. The runtime selects the active SAP document; custom interactions use `sap.contentRoot()` rather than assuming a particular iframe.

For visual table verification, `sap.se16n()` opens the table, applies explicit fields and criteria, verifies the selection, and captures criteria/result screenshots. It supports include/exclude values, ranges, patterns, and multiple selection. It rejects an inherited layout unless one is explicitly requested, because layouts can override output columns. Returned rows cover only the visible grid; the hit count describes the fetched result and can be capped by Max. Number of Hits. SE16N screenshots support the evidence report but do not replace authoritative SQL post-validation.

## Authentication

No spec ever contains credentials or a login step.

Each runner process establishes its own SAP session using a reentrance ticket from your ABAP FS connection, posted through a single-use local form. Its specs start from that runner's authenticated storage state; parallel runners do not share one SAP login. The same mechanism produces the pre-authenticated URLs used for browser exploration and recording — those URLs are single-use, which is why they must be opened exactly as issued.

Setting `webGuiAutoLogin: false` on a connection skips all of it, for landscapes where a gateway handles authentication.

## Execution

`abapfs_run_playwright_tests` runs the real `@playwright/test` CLI as a subprocess, using VS Code's own Node runtime and a copy of Playwright vendored into the extension. Nothing is installed into your test folder and no browser is downloaded — it drives your installed Edge.

Defaults: sequential execution, no retries, 120 seconds per test, and a one-hour global timeout per runner process. Tests run headless unless a visible browser is requested. Each call returns a diagnostic folder under `.playwright-runs/`, containing per-worker JSON reports, runner logs, and traces for failures. `keepArtifacts` also records traces for passing tests; ordinary evidence screenshots are independent and remain enabled unless you decline them.

Independent spec files can run in parallel across separate runner processes and SAP sessions. The concurrency setting defaults to 3 when parallel mode is enabled and is capped at 5; it is a ceiling, not a recommendation for your machine or SAP system. Failure stopping applies per runner process (3 failed tests by default, capped at 10), not across the whole call. Dependent cases must run in ordered sequential batches.

Start sequentially and increase concurrency cautiously. Multiple browsers can strain your computer, and multiple SAP sessions can slow server responses. If timeouts appear only under parallel load, reduce concurrency and rerun the affected cases before treating them as application defects. Other active calls and browser sessions also contribute to load. Do not run the same case on the same system concurrently because its evidence and data-cache paths are shared.

Diagnostic cleanup is best effort, targeting 15 call folders and 500 MB total. Active calls in the current extension process and the just-completed call are protected, so these are not hard bounds. Copy diagnostics you need to preserve before later cleanup. Case evidence in `test-results/` is separate from this diagnostic retention.

## Evidence output

Each case run writes `manifest.json` (every step, timestamp, and note) plus numbered screenshots into its results folder. Previous runs are archived into `runs/<timestamp>/` rather than deleted, and the data cache survives.

Post-run checks land in `verification.json`, recording each check, who performed it, the SQL or tool used, actual versus expected, and its status. Checks a machine can't perform stay `pending-manual` until you confirm them.

`abapfs_build_evidence_report` aggregates all of it into one Word document per program and connection: a title page with the pass/fail summary, a colour-coded results table, and one section per case with every step and screenshot. Where a `verification.json` exists, its checks appear too — so a case that passed on screen but failed its database check shows as failed, and a case with unconfirmed manual checks is visibly not fully proven. Rebuilding is cheap and safe to repeat.

# Mermaid Diagram Creation

[Mermaid](https://mermaid.js.org/) is a text-based diagramming language that lets you describe diagrams as simple text — no drawing tools needed. ABAP FS can generate and display Mermaid diagrams directly in VS Code via Copilot chat.

## How to Create a Diagram

1. Open Copilot Chat (`Ctrl+Alt+I`).
2. Describe the diagram you want. Examples:
   - *"Create a flowchart showing the flow of method `PROCESS_DATA`"*
   - *"Generate a class diagram for `ZCL_MY_CLASS`"*
   - *"Show a sequence diagram for the BAPI call in `ZMY_PROGRAM`"*
3. The diagram renders in an interactive webview at 200% zoom.

## Working with the Diagram Viewer

| Action | How |
|--------|-----|
| Zoom in / out | Use the zoom controls in the webview (20% increments) |
| Save diagram | Click the save button in the webview |

## Supported Diagram Types

Flowchart · Sequence · Class · State · ER · User Journey · Gantt · Pie · Git Graph · Mind Map · Timeline · Sankey · XY Chart · Block · Packet

## Themes

`default` · `dark` · `forest` · `neutral`

Specify a theme in your prompt: *"Create a flowchart … using the dark theme"*

# ABAP Documentation

Look up SAP help for any ABAP keyword directly in VS Code, without leaving the editor.

## How to Use

1. Open an ABAP file in the editor.
2. Place your cursor on the keyword you want to look up (e.g., `SELECT`, `LOOP`, `MODIFY`).
3. Press **F1** — the SAP documentation for that keyword opens immediately.

Alternatively, run **ABAP FS: Show ABAP documentation** from the Command Palette (`Ctrl+Shift+P`).

## What to Expect

- The help content is context-sensitive: it reflects the keyword under the cursor.
- Documentation is fetched from SAP's official help portal and displayed inside VS Code.

# ABAP Dumps Analysis

Analyze ST22 runtime dumps directly in VS Code — no SAP GUI required.

## What This Replaces

In SAP GUI, you'd use **transaction ST22** to find and read dumps. Here, the same data is available in VS Code with AI-powered root cause analysis and fix suggestions.

## Opening the Dumps Panel

**Activity Bar → ABAP FS icon → Dumps**

Or ask Copilot directly (see [Using Copilot](#using-copilot) below).

## Step-by-Step Workflow

1. **Open the Dumps panel** — the list shows each dump's ID, error type, timestamp, and size.
2. **Click a dump** to open the detailed view.
3. **Review the structured analysis** — the extension parses the raw HTML dump content and presents it in a readable format.
4. **Ask Copilot for help** — Copilot can identify the root cause and suggest a fix based on the dump data.

## Using Copilot

Type any of these in the Copilot chat:

| Prompt | What it does |
|---|---|
| `Analyze the latest dumps` | Lists recent dumps and analyzes the most recent one |
| `Show me dumps from today` | Filters to today's dumps |
| `What caused the RABAX error?` | AI root cause analysis on the current dump |
| `Analyze dump with ID xyz123` | Analyzes a specific dump by ID |

## Compared to ST22

| ST22 (SAP GUI) | VS Code Dumps panel |
|---|---|
| Manual navigation through raw HTML | Structured, parsed output |
| No AI assistance | Copilot explains cause and suggests fix |
| Separate tool from your editor | Inline with your code |

# Performance Traces

Analyze ABAP runtime performance directly in VS Code — the equivalent of **SAT** (ABAP Trace) and **ST05** (SQL Trace) in the SAP GUI, but without leaving your editor.

## Opening the Traces Panel

**Activity Bar → ABAP FS icon → Traces**

Or ask Copilot (Ctrl+Alt+I): *"Show me recent trace runs"*

## Workflow

1. **Record a trace** in the SAP system first (via SAT or ST05 as usual).
2. In VS Code, open the **Traces** panel to see your recorded runs.
3. Click a trace run to open it, then choose an analysis action.
4. Ask Copilot to interpret results: *"Analyze this trace for bottlenecks"*

## Analysis Actions

| Action | What it shows | Equivalent in SAP GUI |
|---|---|---|
| **List runs** | Recent trace executions with summary | SAT / ST05 hit list |
| **Analyze run** | Automatic bottleneck detection | SAT summary screen |
| **Get statements** | Statement-level timing (non-aggregated traces) | ST05 statement list |
| **Get hitlist** | Hit counts and total timing (aggregated traces) | SAT aggregated view |
| **List configurations** | Available trace configs on the system | SAT configuration |

> **Note:** For aggregated traces, *Get statements* automatically falls back to the hitlist.

## What Copilot Can Do

Ask Copilot directly instead of navigating the panel:

- *"Show me trace runs from today"*
- *"Analyze trace [name] for bottlenecks"*
- *"What are the slowest SQL statements in the last trace?"*
- *"Is there a database bottleneck in trace [name]?"*

Copilot automatically identifies:

- **Database bottlenecks** — expensive or repeated SELECT statements
- **ABAP processing hotspots** — slow internal table operations or loops
- **Performance outliers** — statements disproportionate to total runtime

## When to Use This vs. SAT/ST05

Use the VS Code Traces panel when you are already working in VS Code and want to stay in context, or when you want Copilot to interpret results for you. Use SAT/ST05 in the SAP GUI when you need to configure detailed trace settings or record a new trace interactively.

# ABAP REPL

Run short ABAP snippets on a connected development or test system and view their output directly in VS Code.

## How It Works

Each time you run a snippet, the SAP-side REPL service:

1. Creates a temporary ABAP report with `INSERT REPORT`.
2. Compiles it with `GENERATE REPORT`.
3. Executes it with `SUBMIT` and captures the list output.
4. Deletes the temporary report immediately after execution.

The code runs on the selected SAP system under your own user and authorizations. It is not a local ABAP interpreter.

!!! warning "Development and test systems only"
    The REPL refuses to execute unless both SAP and ABAP FS identify the target as non-production. If the production status cannot be verified, execution is blocked.

## SAP-Side Setup

The REPL requires:

- Class `ZCL_ABAP_REPL`, implementing `IF_HTTP_EXTENSION`.
- Active SICF service `/sap/bc/z_abap_repl`, handled by `ZCL_ABAP_REPL`.
- `S_DEVELOP` authorization for the executing user.
- `S_ICF` access to the `z_abap_repl` service.

Run **ABAP FS: ABAP REPL Setup Guide** from the Command Palette for the class source and detailed SAP setup steps.

## Running Code

1. Open the Command Palette (`Ctrl+Shift+P`).
2. Run **ABAP FS: Execute ABAP Code**.
3. Read and accept the execution notice.
4. Select a connected SAP system.
5. Enter a snippet, such as:

```abap
WRITE: / 'Hello from ABAP'.
```

6. Run the snippet and review its output, errors, and execution time in the panel.

The panel checks that the REPL service is available before every execution. Only one snippet can run at a time, and each request has a 60-second timeout.

## Security and Auditing

- Executed code has the same authorization scope as your SAP user.
- Production clients are blocked.
- Every execution can be recorded in application log object `ZREPL`, subobject `EXEC`.
- Temporary reports are deleted after execution; no persistent code artifact is intentionally retained.
- The optional application log requires object `ZREPL` and subobject `EXEC` to be created in transaction `SLG0`.

Because this feature executes arbitrary ABAP on a live SAP system, review every snippet before running it.

## Removing the Service

Deactivate and delete SICF service `z_abap_repl`, then delete class `ZCL_ABAP_REPL`. No database or configuration tables are used by the REPL.

# Text Elements Management

Manage translatable text elements (symbols) in ABAP programs, classes, and function groups — the VS Code equivalent of the **Text Elements** tab in SE38/SE24.

**Supported object types:** Programs · Classes · Function Groups

---

## Opening the Text Elements Manager

Three ways to open it for the active file:

| Method | Steps |
|--------|-------|
| Command Palette | `Ctrl+Shift+P` → **ABAP FS: Text Elements Manager** |
| Context menu | Right-click an ABAP file in Explorer → **Text Elements Manager** |
| Copilot | Ask: *"Show me text elements for ZTEST_PROGRAM"* |

---

## What You Can Do

### Read text elements
Works on **all SAP systems**. Displays existing text element IDs and their translations in an interactive webview.

### Create / Update text elements
Available on **newer systems** with ADT text elements API support. Lets you add new symbols or change existing text directly in VS Code — no SAP GUI needed.

> **Older systems fallback:** If the ADT API is not available, the extension automatically opens the text element editor in SAP GUI instead.

---

## Step-by-Step: Editing Text Elements

1. Open an ABAP program, class, or function group in the editor.
2. Press `Ctrl+Shift+P` and run **ABAP FS: Text Elements Manager**.
3. The webview shows all existing text elements for the object.
4. To **add** a new element, enter the ID (e.g. `001`) and text value, then confirm.
5. To **change** an existing element, edit the text inline and save.
6. Changes are applied to the active object on the server.

---

## Compared to SE38 Text Elements

| SE38 / SE24 | VS Code (ABAP FS) |
|-------------|-------------------|
| Navigate to program → Goto → Text Elements | Command Palette or right-click |
| Edit in ABAP editor screen | Interactive webview |
| Save with `Ctrl+S` | Save within the webview |
| Requires SAP GUI | Works directly in VS Code (newer systems) |

---

## System Compatibility

| Operation | Older systems | Newer systems (ADT API) |
|-----------|--------------|------------------------|
| Read | Yes | Yes |
| Create / Update | Opens SAP GUI fallback | Yes, in VS Code |

# Regex Search in Code

Search ABAP source code using plain text or regular expressions (regex). Regex is a pattern language that lets you match variable text — for example, finding any method name that starts with "get", or any word boundary match.

> **Note:** This searches **committed code only**. Unsaved local edits are not visible — use the standard VS Code search (`Ctrl+Shift+F`) for those.

---

## How to Search

Just ask Copilot in plain language:

- *"Find all usages of COMMIT WORK in ZCL_MY_CLASS"*
- *"Search for methods matching 'get_\*' in ZREPORT_ORDERS"*
- *"List all methods in CL_SALV_TABLE"*

Copilot determines whether to use literal or regex matching automatically.

---

## Literal vs. Regex Mode

| Mode | When to use | Example |
|------|-------------|---------|
| **Literal** (default) | Exact text match, fast | `COMMIT WORK` |
| **Regex** | Patterns, wildcards, boundaries | `METHOD.*get` |

### Common Regex Patterns

| Pattern | What it matches | Example |
|---------|-----------------|---------|
| `\bICT\b` | Whole word `ICT` only (not `DICT`) | Word boundary |
| `METHOD.*restrict` | `METHOD` followed by anything then `restrict` | Pattern match |
| `[A-Z]+` | One or more uppercase letters | Character class |
| `^\s*(CLASS-)?METHODS?\s+\w+` | Any method declaration | Class structure |

---

## Searching Multiple Objects

Use wildcard patterns to search across several objects at once:

- *"Find SELECT \* in all Z\* reports"* — searches up to 10 matching objects
- Copilot limits the scope automatically (1–10 objects) to keep results manageable

---

## Viewing Class Structure

To list all methods in a class with their line numbers:

- *"List all methods in ZCL_MY_CLASS"*

Copilot returns each method name and the line where it's declared — useful for navigating large classes.

---

## Extracting a Single Method

To see the complete code of one method:

- *"Show me the FACTORY method in CL_SALV_TABLE"*

Returns everything from `METHOD FACTORY.` to `ENDMETHOD.`, including interface method syntax like `IF_SALV_TABLE~FACTORY`.

---

## Context Lines

By default, Copilot shows 3 lines before and after each match. Ask for more or fewer:

- *"Find RAISE EXCEPTION in ZCL_ORDERS, show 5 lines of context"*

# S/4HANA Readiness Dashboard

Visualize custom code compatibility with S/4HANA using data from SAP's Custom Code Migration tool (transaction SYCM).

## Prerequisites

- Run transaction **SYCM** on your SAP system first — the dashboard reads the analysis tables it populates (`sycm_sitem`, `sycm_cust_refs`, and related tables)
- Works on ECC systems being analyzed for S/4HANA migration

## Opening the Dashboard

Three ways to load it:

| Method | Steps |
|--------|-------|
| Activity Bar | **ABAP FS** panel → **S/4HANA Readiness** section → click **Load Dashboard** |
| Command Palette | `Ctrl+Shift+P` → `ABAP FS: S/4HANA Readiness - Load` |
| Copilot Chat | Ask: *"Load the S/4HANA readiness dashboard"* |

## Reading the Results

The dashboard shows a tree grouped by **simplification item** (SAP Note):

```
DRS310 — 156 references in 42 items
├── Summary
├── 2830416 — Remove usage of BSEG (12 refs)
│   ├── ZMY_REPORT
│   └── ZCL_FINANCE
├── 2780106 — ... (5 refs)
│   └── ZFG_CUSTOM
└── Unlinked References
```

- **Root node** — your connection ID with a total count
- **Simplification Item nodes** — each SAP Note that affects your code, with reference count
- **Custom object nodes** — your Z/Y objects that need to be changed
- **Unlinked References** — references that couldn't be matched to a simplification item

## Working with Results

**Open an object for editing**
Click any custom object node — it opens directly in the editor.

**Run ATC analysis on an object**
Right-click a reference → **Run ATC** — runs ATC checks scoped to that object.

**Get a Copilot fix suggestion**
Right-click a reference → **Ask Copilot to Fix** — opens a Copilot prompt pre-loaded with the compatibility issue details.

**Open the linked SAP Note**
Right-click a simplification item → **Open SAP Note** — opens the note in your browser.

**Filter by name pattern**
Use the filter icon and enter a wildcard pattern, e.g. `Z*PRICING*` or `Y*`, to narrow the list.

**Refresh / Clear**
Use the **Refresh** button to reload from SAP, or **Clear** to remove the dashboard data.

**Multiple systems**
Load dashboards from several connected systems simultaneously — each appears under its own root node.

## ATC Integration

For full readiness analysis, combine the dashboard with ATC:

1. Set your ATC check variant to an S/4HANA readiness variant (e.g. `S4HANA_READINESS`)
2. In your connection settings, set the `atcVariant` property to run this variant by default
3. Use the dashboard to spot affected objects, then right-click → **Run ATC** for detailed per-object findings

# RAP Generator

RAP (RESTful ABAP Programming model) is SAP's modern framework for building OData services on S/4HANA. Building a RAP service manually requires creating many interdependent objects — CDS views, behavior definitions, service definitions, and bindings. The RAP Generator creates the entire stack from a single database table in one step.

## Requirements

- S/4HANA or BTP system with ADT RAP Generator API support
- The source database table must already exist on the system

## Open the RAP Generator

Three ways to open it:

- **Activity Bar** → ABAP FS icon → **RAP Generator** panel
- **Right-click** a database table in the editor → **Generate RAP Service**
- **Command Palette** (`Ctrl+Shift+P`) → `ABAP FS: Generate RAP Service`

## Generate a Service

1. Select your SAP system from the dropdown
2. Enter the source **database table name** — default artifact names are fetched automatically from SAP
3. Review and adjust the generated names (CDS view, behavior definition, service binding, etc.)
4. Set the **package** (leave `$TMP` for local objects; a transport request will be prompted for other packages)
5. Click **Preview** to see the full list of objects that will be created
6. Click **Generate** — all artifacts are created on the server in a single operation

After generation, the service binding opens automatically in the editor.

## Generated Artifacts

| Artifact | Purpose |
|----------|---------|
| CDS Interface View | Data model layer |
| CDS Projection View | Service projection / field selection |
| Behavior Definition | CRUD operations and validations |
| Behavior Implementation Class | ABAP class implementing the behavior |
| Service Definition | Exposes the CDS view as a service |
| Service Binding | Binds to OData V2 or V4 protocol |
| Draft Table | Created for managed scenarios with draft enabled |

## Publish and Test

After generating, the service must be **published** before it can be consumed.

- **Publish**: Click **Publish Service** in the panel, or use `ABAP FS: Publish Service Binding`
- **Test**: Click **Test Service** to open the OData URL in the browser — the extension detects whether the service is published and offers to publish it if not, then builds the correct V2/V4 URL with authentication parameters. Or use `ABAP FS: Test Service Binding`

# ADT Feed Reader

Monitor SAP system events in real-time directly within VS Code — without opening SAP GUI or checking ST22 manually.

## Setup

1. Open the Command Palette (`Ctrl+Shift+P`)
2. Run **ABAP FS: Configure ADT Feeds**
3. Select the system and choose which feeds to subscribe to
4. Open the **Feed Inbox** view in the Activity Bar sidebar

## Supported Feeds

| Feed | Description |
|------|-------------|
| ABAP Runtime Errors | Dumps (equivalent to ST22) |
| ATC Findings | Code quality check results |
| System Messages | Broadcasts sent via SM02 |
| URI Creation Errors | ADT object resolution failures |

> **Note:** Available feeds depend on the SAP system version. Older systems may not support all types.

## Configuration

Each feed can be configured independently per connected system:

- **Polling interval** — how often VS Code checks for new entries (default: 120 seconds; ATC: 24 hours)
- **Notifications** — enable/disable VS Code pop-up alerts for new entries
- **Query filter** — use a built-in template or write a custom OData filter to narrow results

## Working with Entries

- Click an entry to open its details in a WebView panel
- Mark entries as **read** or **unread** to track what you've reviewed
- All feeds appear in a unified **Feed Inbox** — no need to switch between views

## Requirements

The target SAP system must support the ADT Feeds API. Check with your Basis team if feeds are unavailable.

# Dependency Graph Visualizer

Visualize where any ABAP object is used across the system as an interactive, expandable graph.

## Opening the Graph

1. Open an ABAP file in the editor
2. *(Optional)* Place your cursor on a specific method or variable for symbol-level analysis
3. Right-click → **Visualize Dependency Graph**

For graphs with fewer than 100 nodes, the graph renders immediately. For larger graphs, adjust the filters first, then click **Build Graph**.

## Reading the Graph

| Color | Meaning |
|---|---|
| Red | Root object (your starting point) |
| Purple | Nodes you have expanded |
| Other colors | Auto-assigned per object type |

A **double border** on a node means it has more dependencies available to explore.

## Exploring Dependencies

- **Double-click a node** — opens the object in the editor at the exact usage location
- **Right-click a node** — shows a context menu with Open / Expand / Focus options
- **Right-click → Expand Dependencies** — fetches where that object is used and merges results into the graph
- **Hover** — shows object details: type, package, responsible developer, parent class (for methods)

You can expand nodes as many levels deep as needed. Use **Reset to Root** to restore the original graph and clear all expansions.

## Filtering

Use the filter panel to reduce large graphs to what matters:

- **Custom/Standard toggle** — show only Z\*/Y\* objects or only SAP standard objects
- **Object type** — show only CLAS, PROG, FUNC, etc.
- **Name pattern** — wildcards supported (e.g., `Z*MD*`)
- **Usage type** — filter by edge relationship type

Real-time counts show how many objects match each filter. Click **Reset Filters** to clear all.

## Layout Options

| Layout | Best for |
|---|---|
| **Cose** *(default)* | General use — physics-based clustering |
| **Concentric** | Seeing distance from root object |
| **Breadthfirst** | Tree-shaped dependency chains |
| **Circle** | Compact overview |
| **Grid** | Ordered comparison |

## Exporting

Click **Export SVG** to save the current graph as a static image file.

## Requirements

- An ABAP file open in the editor
- An active SAP connection

# ADT Communication Log

Captures and displays every HTTP request and response between VS Code and SAP ADT in real time. Use it to diagnose slow operations, trace connection errors, or understand which ADT APIs the extension calls.

## Start Logging

1. Open the Command Palette (`Ctrl+Shift+P`)
2. Run **ABAP FS: Activate Communication Log**
3. Select the SAP connection to monitor

The **Communication Log** panel opens at the bottom of the screen and immediately begins capturing traffic.

## Stop Logging

Run **ABAP FS: Deactivate Communication Log** from the Command Palette.

> **Note:** The log is held in memory only (up to 2000 entries). Entries are lost when you deactivate logging or close VS Code.

## Reading the Log

Click any entry to expand it and see:

- Query parameters
- Request and response headers
- Request and response bodies (XML and JSON are syntax-highlighted)
- Duration in milliseconds

## Filtering Entries

| Filter | How |
|--------|-----|
| By SAP system | Dropdown — select from all logged connections |
| By HTTP status | Buttons: **Success** (2xx), **Errors** (4xx/5xx), **Pending** |
| By URL | Text search field (200ms debounce) |

## Other Controls

- **Auto-scroll** — Toggle to keep the view pinned to the latest entry
- **Export** — Save all visible entries or a single entry as JSON (useful for bug reports)
- **Clear** — Remove all entries from the current view

## Common Use Cases

- **Slow operations** — Check which API calls take the longest
- **Connection errors** — See the exact HTTP status code and error body returned by SAP
- **Bug reports** — Export the log as JSON and attach it to a GitHub issue
- **Learning the API** — See exactly which ADT endpoints are called for any extension action

# Virtual Tool Grouping Fix

VS Code has an experimental setting (`github.copilot.chat.virtualTools.threshold`) that collapses extension tools into virtual groups when their count exceeds a threshold. When active, Copilot often fails to discover these groups — making all 52 ABAP FS AI tools invisible and unusable.

ABAP FS detects this condition after your first SAP connection and prompts you to fix it.

## When the Prompt Appears

The check runs after you first connect to a SAP system (not at extension activation). It only fires when:

- The virtual tools threshold is greater than `0`
- AI models are available (GitHub Copilot is signed in and active)
- You haven't previously dismissed the prompt

A non-modal notification appears with three options:

| Option | Effect |
|---|---|
| **Disable & Reload** | Sets the threshold to `0` globally and in your workspace, then reloads VS Code |
| **Later** | Skips the prompt this session; asks again on next connection |
| **Don't Ask Again** | Permanently suppresses the prompt |

Choose **Disable & Reload** unless you have a specific reason to keep grouping enabled.

## Fixing It Manually

If you dismissed the prompt and AI tools are still not working:

1. Open Settings (`Ctrl+,`)
2. Search for `virtualTools.threshold`
3. Set `github.copilot.chat.virtualTools.threshold` to `0`
4. Reload VS Code (`Ctrl+Shift+P` → **Developer: Reload Window**)

## Why This Matters

ABAP FS registers 52 specialized tools covering object search, code reading, unit tests, SQL queries, transport management, SAP UI testing, and more. If Copilot cannot see these tools, all AI-powered features stop working. Setting the threshold to `0` disables grouping entirely and keeps all tools available.

> **Note:** This prompt only appears if the experimental grouping feature is active. Most users will never see it.

# Important Considerations

| Feature | Limitation |
|---|---|
| **Create Objects** | Transport request dialogs still appear — object creation is not fully automated. |
| **Text Elements** | Create/Update actions require ADT API support (newer SAP systems only). |
| **Transport Management** | On older systems, some actions fall back to direct table queries. |
| **Code Search** | Searches committed code only — unsaved local changes are not visible. |
| **Mass Activation** | You must select objects from a dialog; activation is not automatic. |

## AI Agent Code Changes

When Copilot edits ABAP code in Agent mode, changes are written to SAP **immediately** — before you accept them. The virtual filesystem locks the object, writes the content, and unlocks it in one step.

- **Keep** — triggers a second save with the accepted content.
- **Undo** — reverts the changes on the server, just like undoing any file edit.

> **Review AI-generated code carefully.** It is live on the SAP server the moment it is written, not only after you click Keep.

# Key Differences: Commands vs Tools

The extension exposes two types of functionality: **commands** you invoke yourself, and **tools** that GitHub Copilot invokes on your behalf.

## Commands — You invoke them

Commands are discrete actions you trigger directly in VS Code.

**How to run a command:**

- Open the Command Palette with `Ctrl+Shift+P` and type `ABAP FS`
- Click a button in the VS Code UI (e.g., editor toolbar, explorer context menu)
- Use a keyboard shortcut

**Examples:**

| Command | What it does |
|---|---|
| `ABAP FS: Create object` | Opens a dialog to create a new ABAP object |
| `ABAP FS: Run ABAP Unit Tests` | Runs unit tests for the current object |
| `ABAP FS: Text Elements Manager` | Opens the text elements editor |

## Language Model Tools — Copilot invokes them

Tools are capabilities the extension exposes to GitHub Copilot. You don't call them directly — instead, you describe what you want in the Copilot chat panel, and Copilot selects and calls the right tool automatically.

**How to use them:**

- Open the Copilot chat panel (`Ctrl+Alt+I`)
- Ask in plain language

**Examples:**

| What you type | Tool Copilot calls |
|---|---|
| "Where is `BAPI_USER_GET_DETAIL` used?" | `abapfs_find_usages` |
| "Show me the code for `ZCL_MY_CLASS`" | `abapfs_get_object_source` |
| "Run ATC checks on this file" | `abapfs_run_atc_analysis` |

> **New to VS Code?** Start with commands for direct actions. Use Copilot chat when you want to explore or analyze SAP objects without knowing the exact steps.

# Privacy & Telemetry

**This extension does not send any data to external servers.** Nothing leaves your machine.

## What is collected

A local CSV file records basic usage statistics — which tools and commands you use, and how many lines of code Copilot changed. This file is stored on your machine only and is never uploaded anywhere.

**File location:**
```
<VS Code Global Storage>/extension-path/telemetry-<date>.csv
```

You can delete these files at any time without affecting the extension.

## Central telemetry for organizations

If your organization wants to aggregate telemetry internally, you can fork the public repository, add your own Azure Application Insights connection string, build a custom VSIX, and distribute it. You retain full control over what is collected, where it is stored, and who can access it.

# Organization Administration

To deploy ABAP FS internally, configure the optional features below before building and distributing your own VSIX.

---

## SAP System Whitelist (Optional)

Restrict which SAP systems and users can connect — for example, to block production connections or limit access to approved developers.

### 1. Create the whitelist file

Base it on `client/src/services/whitelist.example.json`:

```json
{
  "version": {
    "minimumExtensionVersion": "1.0.0"
  },
  "allowedDomains": ["*dev*", "*test*", "*qa*"],
  "developers": [
    {
      "manager": "Team_Lead_Name",
      "userIds": ["developer1", "dev1_alt_id"]
    },
    {
      "manager": "Another_Manager",
      "userIds": ["developer2"]
    }
  ]
}
```

**`developers` structure:** Each object represents **one person**. List all of that person's SAP user IDs (across different systems) in the same `userIds` array — they will be treated as the same individual in telemetry. Do not mix different people into one object.

### 2. Host the file

Deploy it to an internal HTTP/HTTPS URL with no authentication required. Users need read access only.

### 3. Configure the URL

Edit `client/src/services/sapSystemValidator.ts`:

```typescript
private readonly WHITELIST_URL = 'https://your-internal-server.com/whitelist.json';
```

### 4. Enable validation

Both flags default to `true` (whitelist is skipped). Set to `false` to enforce restrictions:

```typescript
private readonly ALLOW_ALL_SYSTEMS = true;  // false = validate against allowedDomains
private readonly ALLOW_ALL_USERS = true;    // false = validate against developers.userIds
```

### How it works

- The extension fetches the whitelist on startup and every 2 hours.
- `allowedDomains` patterns use wildcards (e.g., `*dev*`) matched against the SAP system hostname.
- `userIds` are checked across all developer entries. Both system and user must pass for a connection to succeed.
- If the fetch fails, a hardcoded backup whitelist is used.
- On corporate VPN, the extension retries for up to 10 minutes after startup; a status bar notification is shown during retries.

---

## Telemetry with Application Insights (Optional)

**The VS Code Marketplace version sends no telemetry anywhere.** All usage data is written to local CSV files only (`telemetry-YYYY-MM-DD.csv` in extension storage). Nothing leaves the machine.

This section applies only if you want **central analytics** for your organization.

### What is collected

Each event is an action string (e.g., `command_activate_called`, `tool_search_abap_objects_called`) plus:

| Field | Description |
| --- | --- |
| Anonymous user ID | SHA hash of `hostname + username + platform` — cannot be reversed |
| Session ID | Random ID per VS Code session |
| Extension version | Version number |
| VS Code version | VS Code version number |
| Platform | Windows / Linux / Mac |
| SAP system | System accessed (if applicable) |
| Manager / Team | From whitelist `developers` mapping (if configured) |

**Not collected:** credentials, source code, object names, business data, error messages, performance metrics, HTTP requests, dependencies, or console logs. All Application Insights auto-collection features are disabled by default.

### Setup steps

1. **Fork the repository** on GitHub.

2. **Create an Azure Application Insights resource** in your Azure subscription.

3. **Copy the connection string** from Azure Portal → Application Insights → Overview → Connection String.

4. **Set the connection string** in `client/src/services/appInsightsService.ts`:

   ```typescript
   const connectionString = "InstrumentationKey=YOUR-KEY;IngestionEndpoint=https://..."
   ```

5. **Build and distribute** your VSIX (see [Building and Distributing](#building-and-distributing) below).

### Enabling additional auto-collection

All auto-collection is off by default. To enable any of the following, edit the `initialize()` method in `client/src/services/appInsightsService.ts`:

| Feature | Change |
| --- | --- |
| Exception tracking | `.setAutoCollectExceptions(false)` → `(true)` |
| Performance metrics (CPU/memory) | `.setAutoCollectPerformance(false, false)` → `(true, true)` |
| HTTP request tracking | `.setAutoCollectRequests(false)` → `(true)` |
| Dependency tracking | `.setAutoCollectDependencies(false)` → `(true)` |

You can also add custom tracking anywhere in your code:

```typescript
appInsights.defaultClient.trackEvent({ name: 'my_event' });
appInsights.defaultClient.trackException({ exception: error });
appInsights.defaultClient.trackMetric({ name: 'my_metric', value: 42 });
```

### Telemetry + whitelist integration

When the whitelist `developers` structure is configured, telemetry automatically groups multiple SAP user IDs belonging to the same person. The `manager` field enables team-level analytics (e.g., "which team uses debugging most?") while keeping individual users anonymous.

### How events are stored and sent

- Events are logged to local CSV files first.
- If an App Insights connection string is configured, events are also sent to Azure (batched every 30 seconds).
- If the network is unavailable, events are stored locally and retried.
- Local storage flushes every 5 minutes or when the buffer reaches 25 entries.

---

## Building and Distributing

After completing configuration above:

**Install dependencies:**

```bash
pnpm install
```

**Build and package:**

```bash
# Windows (recommended)
build-and-install.bat

# Or manually:
pnpm build
pnpm package
```

**Distribute** the generated `.vsix` file to your users. They can install it via Extensions → `...` → **Install from VSIX...**
