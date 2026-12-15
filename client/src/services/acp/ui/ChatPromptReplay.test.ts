import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"

const template = readFileSync(
  new URL("../../../../media/acp/chatView.html", import.meta.url),
  "utf8"
)
const start = template.indexOf(
  "        case 'user_message_chunk': {",
  template.indexOf("const type = update.sessionUpdate;")
)
const source = template.slice(start, template.indexOf("        case 'agent_thought_chunk':", start))

it("renders one saved user prompt with chips instead of expanded text and media replay chunks", () => {
  const presentation = {
    text: "Explain",
    attachments: [
      { id: "image", name: "image.png", preview: "data:image/png;base64,aGk=" },
      { id: "code", name: "example.ts", uri: "file:///work/example.ts", textPreview: "const x = 1" }
    ]
  }
  const chatHistory: any[] = []
  const context = {
    chatHistory,
    replayResponseIndex: 0,
    replayPromptPresentations: [presentation],
    finalizeCurrentAssistantTurn: vi.fn(),
    addMessage: vi.fn((role, text, attachments) =>
      chatHistory.push({ kind: "message", role, text, attachments })
    ),
    beginReplayedResponse: () => {
      context.replayResponseIndex++
    },
    addContentBlock: vi.fn(),
    update: {} as any
  }
  for (const content of [
    {
      type: "text",
      text: "Explain\n<context uri='file:///work/example.ts'>expanded contents</context>"
    },
    { type: "image", data: "aGk=", mimeType: "image/png" },
    { type: "resource", resource: { text: "more expanded contents" } }
  ]) {
    context.update = { content }
    runInNewContext(`switch ('user_message_chunk') { ${source} }`, context)
  }
  expect(context.addMessage).toHaveBeenCalledExactlyOnceWith(
    "user",
    "Explain",
    presentation.attachments
  )
  expect(context.addContentBlock).not.toHaveBeenCalled()
  expect(context.replayResponseIndex).toBe(1)
})

it("keeps turn alignment when older prompts have no saved presentation", () => {
  // Sparse indexes are intentional: old conversation turns are not migrated.
  expect(template).toContain("continuing ? replayResponseIndex - 1 : replayResponseIndex")
  expect(template).toContain("session.promptPresentations")
})
