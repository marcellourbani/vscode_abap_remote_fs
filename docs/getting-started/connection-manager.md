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
