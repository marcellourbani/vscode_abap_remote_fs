import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "client", "vendor", "kerberos")
const manifest = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"))
const release = `https://github.com/mongodb-js/kerberos/releases/download/v${manifest.version}`
const staging = await mkdtemp(join(tmpdir(), "abapfs-kerberos-"))

async function download(name, expectedHash) {
  const response = await fetch(`${release}/${name}`, { signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`Kerberos asset ${name}: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const hash = createHash("sha256").update(bytes).digest("hex")
  if (hash !== expectedHash) throw new Error(`Kerberos asset ${name}: SHA-256 mismatch`)
  const archive = join(staging, name)
  await writeFile(archive, bytes)
  return archive
}

try {
  const source = await download(`kerberos-${manifest.version}.tgz`, manifest.sourceSha256)
  execFileSync("tar", ["-xzf", source, "-C", staging, "package/LICENSE"])
  await copyFile(join(staging, "package", "LICENSE"), join(root, "LICENSE"))
  for (const [target, hash] of Object.entries(manifest.targets)) {
    const archive = await download(
      `kerberos-v${manifest.version}-napi-v${manifest.napi}-${target}.tar.gz`,
      hash
    )
    const destination = join(staging, target)
    await mkdir(destination)
    execFileSync("tar", ["-xzf", archive, "-C", destination, "build/Release/kerberos.node"])
    await mkdir(join(root, target), { recursive: true })
    await copyFile(
      join(destination, "build", "Release", "kerberos.node"),
      join(root, target, "kerberos.node")
    )
    console.log(`Prepared Kerberos ${manifest.version}: ${target}`)
  }
} finally {
  await rm(staging, { recursive: true, force: true })
}
