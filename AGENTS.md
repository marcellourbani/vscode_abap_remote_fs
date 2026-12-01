# Agent Configuration for ABAP FS

Agents should prioritize the rules and conventions defined in [CONTRIBUTING.md](CONTRIBUTING.md).

## Critical Instructions

- Run `pnpm format` once after completing the work and before committing, unless the user explicitly asks not to format. Do not format after every edit.
- VERIFY you are not leaving behind temporary files or session plans.
- RESPECT the project structure and monorepo boundaries.
- USE the specific tools available for ABAP research when needed.
- NEVER put system names, IDs, usernames, passwords, URLs, keys, token or any other sensitive info in code, comments, tests or anywhere else - use dummy values or examples only.

## Explore and Reuse Before Editing

- Read `CONTRIBUTING.md`, inspect the working tree, and read the relevant implementation and tests before changing code. Preserve unrelated work already present.
- Search for existing helpers and trace their callers before introducing another implementation. Most ABAP FS operations already have a service or utility; reuse or narrowly extend it instead of duplicating logic.
- Start with the relevant feature under `client/src/services/`, ADT operations under `client/src/adt/`, utilities under `client/src/lib/`, and the appropriate module under `modules/`. These are starting points, not reasons to bypass a wider search.
- Normalize connection IDs with `formatKey()` from `client/src/config.ts`, not hand-written `toLowerCase()` calls. This rule is for connection keys, not arbitrary source text or SAP object names.
- Trace complete call flows, including commands, LM/MCP callers, callbacks, caches, and reconnects. Do not assume a feature was opened earlier or that AI calls tools in a particular order.

## Choosing Connection Accessors

- Do not default to `getClient()`. Decide whether the operation needs a usable connection or must only inspect an existing one.
- Use `await getOrCreateClient(connectionId, clone)` for SAP operations that may be the first operation in the session. Use `await getOrCreateRoot(connectionId)` when the operation needs the filesystem root. Tree expansion is not a prerequisite.
- Keep `getClient()` / `getRoot()` for intentionally existing-only inspection, cleanup, and session-bound internals, or where the same operation has already awaited initialization. These getters throw when unavailable; they are not boolean existence checks.
- Preserve the clone argument: the default returns a stateless clone; `false` returns the original client. Do not change session identity for activation, locks, debugging, or writes by accident.
- If an operation temporarily changes session mode, own that lifecycle in the shared operation and restore the prior mode in `finally`, after unlock/cleanup. Do not blindly reset to stateless: other locks may require the original stateful session.
- Reuse the connection layer's shared initialization and failure handling; do not add parallel login/retry mechanisms. Respect cancelled logins and explicit disconnection.
- Keep constructors, synchronous factories, and event subscription access free of login side effects. Cached services must not retain obsolete clients or roots across reconnects; acquire resources in async operations or use an established invalidation mechanism.
- Propagate initialization/authentication failures; never disguise them as empty search results or missing objects. Keep local-data/cache-only branches and cleanup paths free of unnecessary connection creation.

## LM Tools

- All LM-tool implementations and their tests belong in `client/src/services/lm-tools/`; register them through `registerAllTools()` in that directory's `index.ts` and `registerToolWithRegistry()`. Keep reusable business logic in shared services rather than duplicating it in tools.
- Every LM tool must call `assertToolInvocationAuthorized(options)` from `toolGuard.ts` at the start of `invoke()`. This is mandatory, not optional; use the existing registration and guard patterns rather than inventing another authorization path.
- Validate inputs in `invoke()` before SAP calls or other side effects. MCP calls can bypass `prepareInvocation()`, so validation performed only during preparation does not protect the MCP route.
- In every tool that accepts a connection ID, validate it and normalize it once in `invoke()` with `formatKey()` before using it for clients, services, caches, comparisons, or generated workspace URIs. Preserve optional/omitted IDs for local-only actions or cached-result paging; normalize any ID resolved from a URI or fallback before use. Do not mutate the caller's input object or add manual `toLowerCase()` calls.
- Every LM tool must implement `prepareInvocation()` with a meaningful `invocationMessage`. Describe the actual action selected by the inputs (including object/target/count where useful), not a blanket message for a multi-action tool. Include appropriate confirmation details for consequential actions, but never secrets.
- Keep `prepareInvocation()` free of SAP calls, login, and mutations. It prepares user-facing messages, not prerequisites for `invoke()`.
- When moving/removing a tool, check registration, manifest/MCP exposure, callers, imports, and tests. Do not leave a second registration path or delete code based only on its filename.

## Logging

- Reuse the existing logger; do not add `console.log()` / `console.error()` or create another output channel. In the client use `log` from `client/src/lib` (implemented in `lib/logger.ts`); existing feature loggers also use that channel. The server has its own LSP logging helpers in `server/src/clientManager.ts`; do not import the VS Code client logger into the server.
- Choose the level deliberately: info for useful, infrequent lifecycle/user-operation summaries; debug/trace for diagnostics. `log(...)` in the client is info, not debug.
- Logs inside loops, per-object processing, polling, document events, and other frequently called paths should normally be debug/trace. Info is emitted by default and will clutter the output channel.
- Use the logging APIs actually available in that process; the server helpers do not currently expose `debug()`. Do not mislabel an info-level call as debug; reuse the existing LSP trace facility for verbose diagnostics where appropriate.
- Never log credentials, tokens, cookies, authorization headers, or full sensitive payloads. Report failures with useful context without leaking secrets.

## Validation Workflow

Run commands from the repository root using the package scripts:

```bash
pnpm test                                      # all four test projects
pnpm test --project client                      # one project
pnpm test --project client client/src/adt/conections.lazy.test.ts
pnpm test:watch --project client                # watch mode
pnpm typecheck                                 # source and test types
pnpm compile                                   # bundle client and server
```

- `pnpm test` runs `vitest run` using the root `vitest.config.ts`. Use it instead of invoking Vitest or its Node entry point directly. Project names are `client`, `server`, `abapObject`, and `abapfs`; `sharedapi` has typechecking but no named test project.
- Start with affected tests, then run broader tests and typechecking at sensible checkpoints. Do not rebuild or run `tsc` after every file. Compilation does not replace typechecking.
- Update async mocks and all affected callers when a helper becomes async. Test first use without tree expansion, concurrent initialization, failure/cancellation, reconnects, clone identity, and no-login inspection/cleanup when relevant.
- Unit tests should use mocks and dummy data, not real SAP credentials. A passing suite with backend tests skipped or returning early is not live SAP verification; report that limitation. Do not create or modify live SAP objects just to validate a local refactor unless requested.
- Use `pnpm install` only when dependency setup is actually needed. Do not regenerate the lockfile, install another runner, or bypass the repository scripts as a routine workaround for test failures.
- Update user documentation when behavior or usage changes warrant it, not for every internal refactor or implementation detail.
- Before finishing, inspect the diff and run `git diff --check`. Remove only your own temporary artifacts. Report commands actually run and any skipped/failed checks; do not commit or push unless asked.
- Use the actual shell's syntax. Do not assume Bash brace expansion, quoting, or `;` command chaining works on Windows; run simple commands separately.

## Style Enforcement

- **JSON/JS/TS**: Formatted with Prettier (enforced in [.instructions.md](.instructions.md)).
- **Quotes**: Double quotes for JSON, as-needed for props.
- **Semicolons**: Removed.
