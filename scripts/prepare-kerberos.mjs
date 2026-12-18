import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const clientRequire = createRequire(join(root, "client", "package.json"))
const kerberosPackageRoot = resolve(dirname(clientRequire.resolve("kerberos")), "..")
const kerberosPackage = JSON.parse(
  await readFile(join(kerberosPackageRoot, "package.json"), "utf8")
)
const version = kerberosPackage.version
const napiVersion = kerberosPackage.binary?.napi_versions?.[0]
if (!napiVersion)
  throw new Error(`Kerberos ${version} does not declare a Node-API prebuild version`)
const targets = [
  "darwin-arm64",
  "darwin-x64",
  "linux-arm64",
  "linux-s390x",
  "linux-x64",
  "win32-x64"
]
const output = join(root, "client", ".kerberos-prebuilds")
const staging = await mkdtemp(join(tmpdir(), "abapfs-kerberos-"))
const releaseUrl = `https://api.github.com/repos/mongodb-js/kerberos/releases/tags/v${version}`
// The GitHub API allows only ~60 unauthenticated requests/hour per IP; runners share IP pools and
// intermittently get 403. Use the workflow token when available (CI/release pass GITHUB_TOKEN).
const authHeaders = process.env.GITHUB_TOKEN
  ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
  : {}

try {
  await rm(output, { recursive: true, force: true })
  const releaseResponse = await fetch(releaseUrl, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...authHeaders
    },
    signal: AbortSignal.timeout(60000)
  })
  if (!releaseResponse.ok)
    throw new Error(`Kerberos ${version} release metadata: HTTP ${releaseResponse.status}`)
  const release = await releaseResponse.json()
  if (release.tag_name !== `v${version}`)
    throw new Error(`Kerberos release tag mismatch: expected v${version}, got ${release.tag_name}`)

  for (const target of targets) {
    const name = `kerberos-v${version}-napi-v${napiVersion}-${target}.tar.gz`
    const asset = release.assets.find(candidate => candidate.name === name)
    const expectedHash = asset?.digest?.match(/^sha256:([a-f0-9]{64})$/i)?.[1]
    if (!asset || !expectedHash)
      throw new Error(`Kerberos release metadata has no SHA-256 digest for ${name}`)
    const response = await fetch(asset.browser_download_url, {
      headers: authHeaders,
      signal: AbortSignal.timeout(60000)
    })
    if (!response.ok) throw new Error(`Kerberos asset ${name}: HTTP ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    const hash = createHash("sha256").update(bytes).digest("hex")
    if (hash !== expectedHash) throw new Error(`Kerberos asset ${name}: SHA-256 mismatch`)
    const archive = join(staging, name)
    await writeFile(archive, bytes)
    const targetDir = join(output, target)
    await mkdir(targetDir, { recursive: true })
    execFileSync("tar", ["-xzf", archive, "-C", targetDir, "build/Release/kerberos.node"])
    await copyFile(
      join(targetDir, "build", "Release", "kerberos.node"),
      join(targetDir, "kerberos.node")
    )
    console.log(`Prepared upstream Kerberos ${version} prebuild: ${target}`)
  }
} finally {
  await rm(staging, { recursive: true, force: true })
}
