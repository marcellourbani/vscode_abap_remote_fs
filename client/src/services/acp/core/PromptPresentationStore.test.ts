import { PromptPresentationStore } from "./PromptPresentationStore"
import { FakeUri, resetVscodeFake, vscodeFake } from "../testing/vscodeFake"

vi.mock("vscode", async () => (await import("../testing/vscodeFake")).vscodeFake)

beforeEach(resetVscodeFake)

function disk() {
  const files = new Map<string, Uint8Array>()
  vscodeFake.workspace.fs.readFile.mockImplementation(async uri => {
    const data = files.get(uri.toString())
    if (!data) throw Object.assign(new Error("Missing"), { code: "FileNotFound" })
    return data
  })
  vscodeFake.workspace.fs.writeFile.mockImplementation(async (uri, bytes) => {
    files.set(uri.toString(), bytes)
  })
  return files
}

it("restores exact prompt text, image snapshots and original file URIs after a fresh instance", async () => {
  const files = disk()
  const directory = FakeUri.file("/storage/presentations") as any
  const first = new PromptPresentationStore(directory)
  const prompt = {
    text: "Read this",
    attachments: [
      { id: "image", name: "image.png", preview: "data:image/png;base64,aGk=" },
      { id: "code", name: "example.md", uri: "file:///work/example.md", textPreview: "# Title" }
    ]
  }
  await first.record("Example Agent", "session-one", 2, prompt)
  const restored = new PromptPresentationStore(directory)
  await restored.load("Example Agent", "session-one")
  expect(restored.get("Example Agent", "session-one")).toEqual([null, null, prompt])
  expect(restored.get("Other Agent", "session-one")).toEqual([])
  expect([...files.keys()][0]).toMatch(/\/[a-f0-9]{64}\.json$/)
})

it("does not invent presentation data for older conversations", async () => {
  disk()
  const store = new PromptPresentationStore(FakeUri.file("/storage/presentations") as any)
  await store.load("Example Agent", "older-session")
  expect(store.get("Example Agent", "older-session")).toEqual([])
})

it("rejects invalid indexes and propagates storage failures", async () => {
  disk()
  const store = new PromptPresentationStore(FakeUri.file("/storage/presentations") as any)
  await expect(store.record("a", "s", -1, { text: "x", attachments: [] })).rejects.toThrow(
    "Invalid prompt index"
  )
  vscodeFake.workspace.fs.readFile.mockRejectedValueOnce(new Error("Permission denied"))
  await expect(store.load("a", "s")).rejects.toThrow("Permission denied")
})
