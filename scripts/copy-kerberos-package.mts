import { copyFileSync, mkdirSync, writeFileSync } from "node:fs"
import { join, relative, sep } from "node:path"

/** Ship only the Kerberos files used at runtime. Both processes share the same native prebuilds. */
export function copyKerberosPackage(source: string, destination: string, prebuilds: string) {
  const lib = join(destination, "lib")
  mkdirSync(lib, { recursive: true })
  for (const file of ["package.json", "LICENSE"])
    copyFileSync(join(source, file), join(destination, file))
  copyFileSync(join(source, "lib/index.js"), join(lib, "upstream.js"))

  // Upstream loads the native addon as soon as its entry point is evaluated. Keep that
  // behind the first auth call so missing or incompatible binaries can't block activation.
  writeFileSync(
    join(lib, "index.js"),
    `"use strict"\n\n// Match the upstream SPNEGO mechanism constant without loading its entry point.\nexports.GSS_MECH_OID_SPNEGO = 6\nexports.initializeClient = async (...args) => require("./upstream.js").initializeClient(...args)\n`
  )

  // Use portable separators even when the VSIX is built on Windows.
  const prebuildPath = relative(lib, prebuilds).split(sep).join("/")
  writeFileSync(
    join(lib, "util.js"),
    `"use strict"\n\nconst { existsSync } = require("node:fs")\nconst { join } = require("node:path")\n\nexports.loadBindings = () => {\n  const target = process.platform + "-" + process.arch\n  const binary = join(__dirname, ${JSON.stringify(prebuildPath)}, target, "kerberos.node")\n  if (!existsSync(binary)) throw new Error("Kerberos has no upstream prebuild for " + target)\n  return require(binary)\n}\n`
  )
}
