import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"

const template = readFileSync(
  new URL("../../../../media/acp/chatView.html", import.meta.url),
  "utf8"
)
const source = template.slice(
  template.indexOf("    function handleSend()"),
  template.indexOf("    function renderSuggestedFile()")
)

it("moves attachment chips into the sent message and clears the composer before posting", () => {
  const attachment = { id: "image-1", name: "image.png", preview: "data:image/png;base64,aGk=" }
  const addMessage = vi.fn()
  const renderAttachments = vi.fn()
  const context = {
    promptInput: { value: "Explain this" },
    isProcessing: false,
    chatHistory: [],
    pendingAttachments: [attachment],
    editorSelection: null,
    addMessage,
    renderAttachments,
    chatMascot: { submit: vi.fn() },
    autoGrowInput: vi.fn(),
    vscode: { postMessage: vi.fn() }
  }
  runInNewContext(`${source}; handleSend();`, context)
  expect(addMessage).toHaveBeenCalledWith("user", "Explain this", [attachment])
  expect(context.pendingAttachments).toEqual([])
  expect(renderAttachments).toHaveBeenCalledOnce()
  expect(context.vscode.postMessage).toHaveBeenCalledWith({
    type: "sendPrompt",
    text: "Explain this",
    responseIndex: 0,
    attachmentIds: ["image-1"]
  })
})

it("restores sent attachment metadata from webview history", () => {
  expect(template).toContain(
    "addMessageDOM(item.role, item.text, item.responseMeta, item.attachments)"
  )
  expect(template).not.toContain("'[Attached: '")
})
