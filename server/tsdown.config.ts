import { defineConfig } from "tsdown"
import { cpSync, existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const serverDir = resolve(fileURLToPath(import.meta.url), "..")
const at = (path: string) => resolve(serverDir, path)
const packageDir = (name: string) =>
  dirname(createRequire(at("package.json")).resolve(`${name}/package.json`))
const copyKerberos = () => {
  const source = packageDir("kerberos")
  const destination = at("dist/node_modules/kerberos")
  mkdirSync(destination, { recursive: true })
  cpSync(realpathSync(source), destination, { recursive: true, force: true, dereference: true })
  for (const target of [
    "darwin-arm64",
    "darwin-x64",
    "linux-arm64",
    "linux-s390x",
    "linux-x64",
    "win32-x64"
  ]) {
    const prebuild = at(`../client/.kerberos-prebuilds/${target}/kerberos.node`)
    if (!existsSync(prebuild)) throw new Error(`Missing upstream Kerberos prebuild: ${target}`)
    const targetDir = resolve(destination, "prebuilds", target)
    mkdirSync(targetDir, { recursive: true })
    cpSync(prebuild, resolve(targetDir, "kerberos.node"))
  }
  writeFileSync(
    resolve(destination, "lib/util.js"),
    `"use strict"\n\nfunction loadBindings() {\n  const target = process.platform + "-" + process.arch\n  const supported = new Set(["darwin-arm64", "darwin-x64", "linux-arm64", "linux-s390x", "linux-x64", "win32-x64"])\n  if (!supported.has(target)) throw new Error("Kerberos has no upstream prebuild for " + target)\n  return require(require("node:path").join(__dirname, "..", "prebuilds", target, "kerberos.node"))\n}\n\nmodule.exports = { loadBindings }\n`
  )
}

// tsdown build for the ABAP FS language server.
//   dist/server.js  (ESM, minified w/ keep_classnames; only `vscode` external)
// server/package.json is "type":"module", so server.js is ESM; vscode-languageclient
// launches it over IPC (ESM IPC launch is validated by the activation spike).
// Type-checking stays with `pnpm typecheck` (tsc --noEmit); tsdown/Oxc only strips types.

// Force the stable .js extension; under "type":"module" .js is ESM.
const outJs = () => ({ js: ".js" as const })

// Old Terser used `keep_classnames: true` (class names only).
const keepClassNames = { function: false, class: true }

export default defineConfig({
  entry: { server: "src/server.ts" },
  outDir: "dist",
  tsconfig: "tsconfig.json",
  format: "esm",
  platform: "node",
  dts: false,
  clean: true, // server/dist holds only server.js — safe to clean
  sourcemap: true,
  outExtensions: outJs,
  // Inline every dependency (vscode-languageserver, lodash, …); the server ships bundled.
  deps: { alwaysBundle: [/.*/] },
  // @abaplint-style constructor.name keying needs class names kept in compress AND mangle.
  minify: { compress: { keepNames: keepClassNames }, mangle: { keepNames: keepClassNames } },
  // ESM has no __dirname/__filename/require; inject them so bundled source keeps working.
  shims: true,
  inputOptions: { external: ["vscode", "kerberos"] },
  outputOptions: { codeSplitting: false },
  plugins: [{ name: "abapfs:copy-kerberos", writeBundle: copyKerberos }]
})
