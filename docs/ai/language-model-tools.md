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
17a. **abapfs_run_class** — Run an allowlisted console class and return its output. Off by default; see [Class Run Tool](class-run.md)

### Transport & Text

18. **abapfs_manage_transports** — Get transport details, list user transports, compare transports. Falls back to direct SQL on older systems.
19. **abapfs_get_object_transport_status** — Read the current transport-lock status for exactly one ABAP object. Returns locked, not locked, or local details; it is read-only and does not accept bulk input.
19a. **abapfs_set_transport_for_next_object_save** — Arm a short-lived, user-approved transport for the next save of one exact `adt://` resource. The choice is revalidated at the write boundary; it never silently chooses another request.
20. **abapfs_manage_text_elements** — Read, create, or update text elements in programs, classes, or function groups. READ works on all systems; CREATE/UPDATE requires a newer system.

### Data & SQL

21. **abapfs_run_sql_query** — Run ABAP SQL queries and display results in an interactive table view
22. **abapfs_get_sql_syntax** — Get ABAP SQL syntax rules (Copilot calls this before writing queries to avoid syntax errors)
23. **abapfs_workbook_cell_settings** — Read or set the cell names, system markers and row limits of an [SAP Data Workbook](../data-query/data-workbooks.md) (`.sapwb`); notebook editing tools cannot set them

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

See [Repository Comparison](../repository-comparison/index.md) for the complete workflow and safety boundaries.

### SAP Customizing

These tools cover finding settings, reading and comparing entries, and previewing approved configuration changes. The optional SAP service must be ready on the selected connection before the dedicated tools can be used. The readiness check itself is read-only and available without that installation.

| Tool | Purpose |
| --- | --- |
| **abapfs_check_customizing_setup** | Check readiness for the selected SAP connection; does not install anything |
| **abapfs_search_img** | Find IMG activities by business description |
| **abapfs_describe_customizing** | Show a setting's tables, fields, keys, and maintenance details |
| **abapfs_read_customizing** | Read selected main-table entries; separate descriptions need their own check |
| **abapfs_diff_customizing** | Compare reference and target entries in the same system |
| **abapfs_plan_customizing_change** | Compare the entries a copy may add or replace; does not save a change |
| **abapfs_apply_customizing** | Preview and perform a reference copy or an edit of selected fields |
| **abapfs_create_customizing** | Preview and create explicit rows with complete keys |
| **abapfs_delete_customizing** | Preview and delete matching entries through SAP maintenance |
| **abapfs_get_customizing_status** | Follow a previously submitted change without submitting it again |

A dry run is required before every change. Existing or explicitly requested new Customizing requests can be used, and the returned number is reused for related work. Setup is handled through the panel rather than a deployment tool.

See [SAP Customizing](../customizing/index.md) for setup choices, workflows, languages, request handling, updates, and troubleshooting.

### Documentation

49. **abapfs_build_test_documentation** — Generate a Word document from Playwright test screenshots, organized by scenario
