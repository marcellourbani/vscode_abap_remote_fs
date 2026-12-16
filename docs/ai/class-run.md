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
