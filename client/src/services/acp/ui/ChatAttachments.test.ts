import { runInNewContext } from "node:vm"
import {
  ChatAttachmentOpener,
  CHAT_ATTACHMENTS_SCRIPT,
  loadFileAttachmentPreview
} from "./ChatAttachments"
import { resetVscodeFake, vscodeFake, FakeUri } from "../testing/vscodeFake"

vi.mock("vscode", async () => (await import("../testing/vscodeFake")).vscodeFake)
vi.mock("../../../adt/conections", () => ({ ADTSCHEME: "adt" }))

beforeEach(resetVscodeFake)

it("opens an attached file with VS Code, not an external application", async () => {
  const opener = new ChatAttachmentOpener()
  await opener.open({ id: "file", name: "example.txt", uri: "file:///work/example.txt" })
  expect(vscodeFake.commands.executeCommand).toHaveBeenCalledWith(
    "vscode.open",
    FakeUri.parse("file:///work/example.txt")
  )
})

it("opens the original virtual ABAP file without writing a local copy", async () => {
  const uri = "adt://example/sap/bc/adt/programs/programs/zexample/source/main"
  await new ChatAttachmentOpener().open({
    id: "abap",
    name: "zexample.prog.abap",
    uri,
    textPreview: "REPORT zexample."
  })
  expect(vscodeFake.commands.executeCommand).toHaveBeenCalledWith("vscode.open", FakeUri.parse(uri))
  expect(vscodeFake.workspace.fs.writeFile).not.toHaveBeenCalled()
})

it("materializes pasted images under a private temporary directory and cleans up", async () => {
  const opener = new ChatAttachmentOpener()
  await opener.open({
    id: "image",
    name: "../../unsafe.png",
    preview: "data:image/png;base64,aGk="
  })
  const [uri, bytes] = vscodeFake.workspace.fs.writeFile.mock.calls[0]
  expect(uri.path).not.toContain("unsafe")
  expect(uri.path).toMatch(/abapfs-chat-[\w-]+\/[\w-]+\.png$/)
  expect(Buffer.from(bytes).toString()).toBe("hi")
  expect(vscodeFake.commands.executeCommand).toHaveBeenCalledWith("vscode.open", uri)
  opener.dispose()
  expect(vscodeFake.workspace.fs.delete).toHaveBeenCalledWith(expect.anything(), {
    recursive: true
  })
})

it.each(["command:example", "https://example.invalid/image.png", "javascript:alert(1)"])(
  "rejects unsafe attachment URI %s",
  async uri => {
    await expect(new ChatAttachmentOpener().open({ id: "bad", name: "bad", uri })).rejects.toThrow()
    expect(vscodeFake.commands.executeCommand).not.toHaveBeenCalled()
  }
)

it("rejects SVG and malformed image payloads", async () => {
  const opener = new ChatAttachmentOpener()
  await expect(
    opener.open({ id: "bad", name: "bad.svg", preview: "data:image/svg+xml;base64,aGk=" })
  ).rejects.toThrow()
  expect(vscodeFake.workspace.fs.writeFile).not.toHaveBeenCalled()
})

function renderHarness() {
  const elements: any[] = []
  const document = {
    createElement: (tag: string) => {
      const element = {
        tag,
        children: [] as any[],
        addEventListener: vi.fn(),
        setAttribute: vi.fn(),
        appendChild(child: any) {
          this.children.push(child)
        }
      }
      elements.push(element)
      return element
    }
  }
  const vscode = { postMessage: vi.fn() }
  const { render, createChip } = runInNewContext(
    `${CHAT_ATTACHMENTS_SCRIPT}; ({ render: renderSentAttachments, createChip: createAttachmentChip })`,
    {
      document,
      vscode
    }
  )
  const parent = document.createElement("div")
  return { render, createChip, parent, elements, vscode }
}

it("renders named chips and raster previews without parsing filenames as HTML", () => {
  const h = renderHarness()
  const attachment = { id: "image", name: "<image>.png", preview: "data:image/png;base64,aGk=" }
  h.render(h.parent, [attachment])
  const button = h.elements.find(el => el.tag === "button")
  expect(button.textContent).toBe("<image>.png")
  expect(h.elements.find(el => el.tag === "img").alt).toBe("<image>.png")
  button.addEventListener.mock.calls[0][1]()
  expect(h.vscode.postMessage).toHaveBeenCalledWith({ type: "openAttachment", attachment })
})

it("composer chips preview and open images with a separate accessible remove button", () => {
  const h = renderHarness()
  const attachment = { id: "image", name: "image.png", preview: "data:image/png;base64,aGk=" }
  const chip = h.createChip(attachment, true)
  const buttons = chip.children.filter((el: any) => el.tag === "button")
  expect(buttons).toHaveLength(2)
  expect(h.elements.find(el => el.tag === "img").src).toBe(attachment.preview)
  buttons[0].addEventListener.mock.calls[0][1]()
  expect(h.vscode.postMessage).toHaveBeenLastCalledWith({ type: "openAttachment", attachment })
  buttons[1].addEventListener.mock.calls[0][1]()
  expect(h.vscode.postMessage).toHaveBeenLastCalledWith({ type: "removeAttachment", id: "image" })
  expect(buttons[1].setAttribute).toHaveBeenCalledWith("aria-label", "Remove image.png")
})

it.each([false, true])("renders plain text previews safely in chips (composer=%s)", removable => {
  const h = renderHarness()
  h.createChip(
    {
      id: "code",
      name: "example.md",
      uri: "file:///work/example.md",
      textPreview: "<script>not HTML</script>"
    },
    removable
  )
  expect(h.elements.find(el => el.tag === "pre").textContent).toBe("<script>not HTML</script>")
  expect(h.elements.find(el => el.tag === "button").disabled).toBe(false)
})

it("reads bounded text previews without opening or copying files", async () => {
  const uri = FakeUri.file("/work/example.md")
  vscodeFake.workspace.fs.stat.mockResolvedValue({ size: 6 })
  vscodeFake.workspace.fs.readFile.mockResolvedValue(Buffer.from("# Test"))
  expect(await loadFileAttachmentPreview(uri as any)).toEqual({ textPreview: "# Test" })
  expect(vscodeFake.commands.executeCommand).not.toHaveBeenCalled()
  expect(vscodeFake.workspace.fs.writeFile).not.toHaveBeenCalled()
})

it("prefers unsaved editor text for previews", async () => {
  const uri = FakeUri.file("/work/example.ts")
  const getText = vi.fn(() => "unsaved")
  vscodeFake.workspace.textDocuments.push({ uri, getText } as any)
  expect(await loadFileAttachmentPreview(uri as any)).toEqual({ textPreview: "unsaved" })
  expect(vscodeFake.workspace.fs.readFile).not.toHaveBeenCalled()
})

it("skips oversized text and binary content", async () => {
  const uri = FakeUri.file("/work/example.txt")
  vscodeFake.workspace.fs.stat.mockResolvedValue({ size: 300000 })
  expect(await loadFileAttachmentPreview(uri as any)).toBeUndefined()
  expect(vscodeFake.workspace.fs.readFile).not.toHaveBeenCalled()
  vscodeFake.workspace.fs.stat.mockResolvedValue({ size: 3 })
  vscodeFake.workspace.fs.readFile.mockResolvedValue(Buffer.from("a\u0000b"))
  expect(await loadFileAttachmentPreview(uri as any)).toBeUndefined()
})

it("does not render unsafe preview sources", () => {
  const h = renderHarness()
  h.render(h.parent, [{ name: "image", preview: "javascript:alert(1)" }])
  expect(h.elements.some(el => el.tag === "img")).toBe(false)
})
