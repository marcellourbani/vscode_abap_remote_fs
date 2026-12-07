import { defineConfig } from "tsdown"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { copyKerberosPackage } from "../scripts/copy-kerberos-package.mts"

const serverDir = resolve(fileURLToPath(import.meta.url), "..")
const at = (path: string) => resolve(serverDir, path)
const copyKerberosAssets = () =>
  copyKerberosPackage(
    dirname(createRequire(at("package.json")).resolve("kerberos/package.json")),
    at("dist/node_modules/kerberos"),
    at("../client/dist/vendor/kerberos-prebuilds")
  )

// tsdown build for the ABAP FS language server.
//   dist/server.js  (ESM, minified w/ keep_classnames; `vscode` and `kerberos` external)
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
  clean: true,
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
  plugins: [{ name: "abapfs:copy-kerberos-package", writeBundle: copyKerberosAssets }]
})
