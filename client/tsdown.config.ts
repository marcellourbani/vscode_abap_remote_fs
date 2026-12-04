import { defineConfig } from "tsdown"
import { cpSync, copyFileSync, existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs"
import { basename, dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

// tsdown build for the ABAP FS extension client.
// Three ESM outputs (Oxc transform and minify in one Rust pass):
//   dist/extension.js      (main extension, minified w/ keep_classnames)
//   dist/jsWorkerEntry.js  (notebook JS worker, spawned by path — self-contained)
//   dist/runtime/index.js  (SAP testing runtime, UNMINIFIED, @playwright/test external)
// Every package.json is "type":"module", so these .js files are ESM at runtime.
//
// Type-checking stays with `pnpm typecheck` (tsc --noEmit); tsdown/Oxc only strips types.

const clientDir = resolve(fileURLToPath(import.meta.url), "..")
const at = (p: string) => resolve(clientDir, p)

// VS Code loads the bundle via import of a .js file ("main": "./client/dist/extension.js");
// under "type":"module" that .js is ESM. Force the stable .js extension.
const outJs = () => ({ js: ".js" as const })

// Old Terser used `keep_classnames: true` (class names only). Preserve class names through
// mangling; function names may still be mangled.
const keepClassNames = { function: false, class: true }
// @abaplint/core keys statement handlers on `handler.constructor.name`, so class names must
// survive BOTH the compressor and the mangler — mangle.keepNames alone is insufficient.
const minifyKeepClasses = {
  compress: { keepNames: keepClassNames },
  mangle: { keepNames: keepClassNames }
}

// --- asset copying ------------------------------------------------------------------------
// Drop debug sidecars (*.js.txt) + readmes from vendored trees, keep LICENSE/NOTICE.
const skipSidecarsAndReadme = (s: string) => !(basename(s) === "README.md" || s.endsWith(".js.txt"))
const skipReadme = (s: string) => basename(s) !== "README.md"

function copyDir(src: string, dest: string, filter?: (s: string) => boolean) {
  if (!existsSync(src)) throw new Error(`copy-assets: required source missing: ${src}`)
  // pnpm links deps as Windows junctions, which cpSync's `dereference` doesn't resolve.
  const realSrc = realpathSync(src)
  mkdirSync(dest, { recursive: true })
  cpSync(realSrc, dest, { recursive: true, force: true, dereference: true, filter })
}

// pnpm's node_modules is not flat, so vendored packages must be located by module resolution.
// Transitive packages resolve from their parent package rather than from the client.
function packageDir(pkg: string, from = at("package.json")): string {
  try {
    return dirname(createRequire(from).resolve(`${pkg}/package.json`))
  } catch {
    throw new Error(`copy-assets: cannot resolve package ${pkg} from ${from}`)
  }
}
function copyFile(src: string, dest: string, optional = false) {
  if (!existsSync(src)) {
    if (optional) return
    throw new Error(`copy-assets: required source missing: ${src}`)
  }
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(src, dest)
}

function copyClientAssets() {
  if (existsSync(at("media"))) copyDir(at("media"), at("dist/media"))
  copyKerberosPackage()
  // The notifier's native executables cannot be inlined into the JavaScript bundle.
  const notifierPkg = packageDir("node-notifier")
  copyDir(resolve(notifierPkg, "vendor"), at("dist/vendor/node-notifier"))
  copyFile(resolve(notifierPkg, "LICENSE"), at("dist/vendor/node-notifier/LICENSE"))
  // documentationTool.ts reads this at runtime — fail the build if it's missing.
  copyFile(at("../DOCUMENTATION.md"), at("dist/media/DOCUMENTATION.md"))
  // The agent chat webview renders VS Code's codicons, which webviews don't get from the host.
  const codiconsPkg = packageDir("@vscode/codicons")
  for (const file of ["codicon.css", "codicon.ttf"])
    copyFile(resolve(codiconsPkg, "dist", file), at(`dist/media/codicons/${file}`))
  copyFile(resolve(codiconsPkg, "LICENSE"), at("dist/media/codicons/LICENSE"))
  // Render streamed and historical ACP Markdown locally, without host message round trips.
  const markedPkg = packageDir("marked")
  copyFile(resolve(markedPkg, "lib/marked.umd.js"), at("dist/media/acp/marked.umd.js"))
  copyFile(resolve(markedPkg, "LICENSE.md"), at("dist/media/acp/marked.LICENSE.md"))
  // The Playwright vendor config + globalSetup are built from templates/*.ts by their own
  // tsdown entries (below) into dist/vendor/*.js. Keep the boundary ESM so import.meta.dirname
  // works both when the source is tested and when Playwright loads the emitted config.
  mkdirSync(at("dist/vendor"), { recursive: true })
  writeFileSync(at("dist/vendor/package.json"), JSON.stringify({ type: "module" }) + "\n")
  // Real node_modules layout so Playwright's runner can require.resolve its worker entry.
  const nm = at("dist/vendor/node_modules")
  const playwrightDir = packageDir("playwright")
  const typesNodeDir = packageDir("@types/node")
  const sources: [string, string, (s: string) => boolean][] = [
    ["playwright", playwrightDir, skipSidecarsAndReadme],
    ["playwright-core", packageDir("playwright-core", playwrightDir), skipSidecarsAndReadme],
    ["@playwright/test", packageDir("@playwright/test"), skipSidecarsAndReadme],
    ["@types/node", typesNodeDir, skipSidecarsAndReadme],
    ["undici-types", packageDir("undici-types", typesNodeDir), skipReadme]
  ]
  for (const [pkg, src, filter] of sources) copyDir(src, resolve(nm, pkg), filter)
}

function copyKerberosPackage() {
  const packageRoot = packageDir("kerberos")
  const destination = at("dist/node_modules/kerberos")
  copyDir(
    packageRoot,
    destination,
    source => skipSidecarsAndReadme(source) && !source.endsWith("/build/Release/kerberos.node")
  )
  const prebuildRoot = at(".kerberos-prebuilds")
  const sharedPrebuildRoot = at("dist/vendor/kerberos-prebuilds")
  for (const target of [
    "darwin-arm64",
    "darwin-x64",
    "linux-arm64",
    "linux-s390x",
    "linux-x64",
    "win32-x64"
  ])
    copyFile(
      resolve(prebuildRoot, target, "kerberos.node"),
      resolve(sharedPrebuildRoot, target, "kerberos.node")
    )
  writeFileSync(
    resolve(destination, "lib/util.js"),
    `"use strict"\n\nfunction loadBindings() {\n  const target = process.platform + "-" + process.arch\n  const supported = new Set(["darwin-arm64", "darwin-x64", "linux-arm64", "linux-s390x", "linux-x64", "win32-x64"])\n  if (!supported.has(target)) throw new Error("Kerberos has no upstream prebuild for " + target)\n  return require(require("node:path").join(__dirname, "../../../vendor/kerberos-prebuilds", target, "kerberos.node"))\n}\n\nmodule.exports = { loadBindings }\n`
  )
}

// `addWatchFile` keeps `--watch` honest (recopies on edits); `writeBundle` runs after the
// output is on disk.
const copyClientAssetsPlugin = {
  name: "abapfs:copy-client-assets",
  buildStart(this: { addWatchFile(id: string): void }) {
    this.addWatchFile(at("media"))
    this.addWatchFile(at(".kerberos-prebuilds"))
    this.addWatchFile(at("../DOCUMENTATION.md"))
    this.addWatchFile(at("templates"))
  },
  writeBundle() {
    copyClientAssets()
  }
}
const copyRuntimeAssetsPlugin = {
  name: "abapfs:copy-runtime-assets",
  // index.js/index.d.ts resolve by convention for a plain require, but node16/nodenext
  // test-folder resolution needs a package.json to find `@sap-testing/runtime`.
  writeBundle() {
    copyFile(at("templates/runtime-package.json"), at("dist/runtime/package.json"))
  }
}

// deps.alwaysBundle inlines every dependency; host/spec packages and kerberos stay external.
// The package script
// pre-cleans dist once, so each entry must leave outputs from the other entries intact.
const shared = {
  format: "esm" as const,
  platform: "node" as const,
  dts: false,
  clean: false,
  outExtensions: outJs,
  // ESM has no __dirname/__filename/require; inject them so bundled source keeps working.
  shims: true,
  deps: { alwaysBundle: [/.*/] },
  outputOptions: { codeSplitting: false } // single self-contained file per entry
}

export default defineConfig([
  {
    ...shared,
    entry: { extension: "src/extension.ts" },
    outDir: "dist",
    tsconfig: "tsconfig.json",
    sourcemap: true,
    minify: minifyKeepClasses,
    inputOptions: { external: ["vscode", "kerberos", /^@playwright\/mcp(\/|$)/] },
    plugins: [copyClientAssetsPlugin]
  },
  {
    ...shared,
    entry: { mcpStdioBridge: "src/services/acp/mcpStdioBridge.ts" },
    outDir: "dist",
    tsconfig: "tsconfig.json",
    sourcemap: false,
    minify: minifyKeepClasses,
    inputOptions: { external: ["vscode"] }
  },
  {
    ...shared,
    entry: { jsWorkerEntry: "src/notebooks/jsWorkerEntry.ts" },
    outDir: "dist",
    tsconfig: "tsconfig.json",
    sourcemap: true,
    minify: minifyKeepClasses,
    inputOptions: { external: ["vscode", /^@playwright\/mcp(\/|$)/] }
  },
  {
    ...shared,
    entry: { repositoryFormatWorkerEntry: "src/services/repositoryWorkflow/formatWorkerEntry.ts" },
    outDir: "dist",
    tsconfig: "tsconfig.json",
    sourcemap: true,
    minify: minifyKeepClasses,
    inputOptions: { external: ["vscode", /^@playwright\/mcp(\/|$)/] }
  },
  {
    ...shared,
    entry: { repositoryUsageWorkerEntry: "src/services/repositoryUsage/dependencyWorkerEntry.ts" },
    outDir: "dist",
    tsconfig: "tsconfig.json",
    sourcemap: true,
    minify: minifyKeepClasses,
    inputOptions: { external: ["vscode"] }
  },
  {
    ...shared,
    dts: true,
    entry: { index: "src/services/testing/runtime/index.ts" },
    outDir: "dist/runtime",
    tsconfig: "tsconfig.json",
    sourcemap: false,
    minify: false,
    inputOptions: { external: ["@playwright/test", /^@playwright\/test(\/|$)/] },
    plugins: [copyRuntimeAssetsPlugin]
  },
  // Playwright vendor config + globalSetup: authored in templates/*.ts, emitted as ESM .js into
  // dist/vendor for the Playwright CLI to load directly. Playwright stays external (resolved from
  // the vendored dist/vendor/node_modules).
  {
    format: "esm" as const,
    platform: "node" as const,
    dts: false,
    clean: false,
    outExtensions: outJs,
    entry: { "vendor/playwright.config": "templates/playwright.config.ts" },
    outDir: "dist",
    tsconfig: "tsconfig.json",
    sourcemap: false,
    minify: false,
    inputOptions: { external: ["@playwright/test", "playwright", /^@playwright\//] },
    outputOptions: { codeSplitting: false }
  },
  {
    format: "esm" as const,
    platform: "node" as const,
    dts: false,
    clean: false,
    outExtensions: outJs,
    entry: { "vendor/sso-global-setup": "templates/sso-global-setup.ts" },
    outDir: "dist",
    tsconfig: "tsconfig.json",
    sourcemap: false,
    minify: false,
    inputOptions: { external: ["@playwright/test", "playwright", /^@playwright\//] },
    outputOptions: { codeSplitting: false }
  }
])
