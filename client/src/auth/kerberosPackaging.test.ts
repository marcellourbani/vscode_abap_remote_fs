import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { copyKerberosPackage } from "../../../scripts/copy-kerberos-package.mts"

const requirePackage = createRequire(import.meta.url)

test("packages Kerberos without a build-host binary and defers native loading until auth", async () => {
  const root = mkdtempSync(join(tmpdir(), "abapfs-kerberos-test-"))
  try {
    const source = join(root, "source")
    const destination = join(root, "dist", "node_modules", "kerberos")
    mkdirSync(join(source, "lib"), { recursive: true })
    mkdirSync(join(source, "build", "Release"), { recursive: true })
    writeFileSync(join(source, "package.json"), JSON.stringify({ main: "lib/index.js" }))
    writeFileSync(join(source, "LICENSE"), "fixture")
    writeFileSync(join(source, "build", "Release", "kerberos.node"), "build host only")
    writeFileSync(join(source, "lib", "index.js"), 'require("./util.js").loadBindings()')

    copyKerberosPackage(source, destination, join(root, "dist", "vendor", "kerberos-prebuilds"))

    expect(readdirSync(destination).sort()).toEqual(["LICENSE", "lib", "package.json"])
    const kerberos: typeof import("kerberos") = requirePackage(destination)
    expect(kerberos.GSS_MECH_OID_SPNEGO).toBe(6)
    await expect(kerberos.initializeClient("HTTP@example.com")).rejects.toThrow(
      `Kerberos has no upstream prebuild for ${process.platform}-${process.arch}`
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
