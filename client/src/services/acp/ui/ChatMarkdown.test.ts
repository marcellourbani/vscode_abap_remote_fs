import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import * as marked from "marked"

const source = readFileSync(
  new URL("../../../../media/acp/chatMarkdown.js", import.meta.url),
  "utf8"
)

function harness() {
  const frames: Array<() => void> = []
  const onRender = vi.fn()
  const context = {
    marked,
    URL,
    onRender,
    requestAnimationFrame: (fn: () => void) => frames.push(fn)
  }
  const renderer = runInNewContext(
    `${source}; createChatMarkdownRenderer(marked, onRender)`,
    context
  )
  const element = () => ({
    innerHTML: "",
    textContent: "",
    isConnected: true,
    classList: { add: vi.fn(), remove: vi.fn() }
  })
  return { renderer, frames, onRender, element }
}

describe("ACP chat Markdown", () => {
  it("renders restored assistant messages immediately without a host round trip", () => {
    const { renderer, element, frames } = harness()
    const el = element()
    renderer.render(el, "## History\n\n**Readable** and `code`")
    expect(el.innerHTML).toContain("<h2>History</h2>")
    expect(el.innerHTML).toContain("<strong>Readable</strong>")
    expect(el.innerHTML).toContain("<code>code</code>")
    expect(el.classList.add).toHaveBeenCalledWith("md-rendered")
    expect(frames).toHaveLength(0)
  })

  it("coalesces chunks per frame and renders before the response finishes", () => {
    const { renderer, element, frames, onRender } = harness()
    const el = element()
    renderer.schedule(el, "**Bo")
    renderer.schedule(el, "**Bold**\n\n- first")
    expect(frames).toHaveLength(1)
    frames.shift()!()
    expect(el.innerHTML).toContain("<strong>Bold</strong>")
    expect(el.innerHTML).toContain("<li>first</li>")
    expect(onRender).toHaveBeenCalledOnce()
    renderer.schedule(el, "**Bold**\n\n- first\n- second")
    frames.shift()!()
    expect(el.innerHTML).toContain("<li>second</li>")
  })

  it("renders safe links without falling back to plain text", () => {
    const { renderer, element } = harness()
    const el = element()
    renderer.render(
      el,
      '## Links\n\n[**Issue**](https://example.com/issues/123 "Details") and [email](mailto:dev@example.com)'
    )
    expect(el.innerHTML).toContain("<h2>Links</h2>")
    expect(el.innerHTML).toContain(
      '<a href="https://example.com/issues/123" title="Details"><strong>Issue</strong></a>'
    )
    expect(el.innerHTML).toContain('<a href="mailto:dev@example.com">email</a>')
    expect(el.classList.remove).not.toHaveBeenCalled()
  })

  it("keeps Markdown rendered when a streamed link becomes complete", () => {
    const { renderer, element, frames } = harness()
    const el = element()
    renderer.schedule(el, "## Progress\n\n[Issue](https://example.com/issues/")
    frames.shift()!()
    expect(el.innerHTML).toContain("<h2>Progress</h2>")

    const complete = "## Progress\n\n[Issue](https://example.com/issues/123)\n\n**Done**"
    renderer.schedule(el, complete)
    frames.shift()!()
    expect(el.innerHTML).toContain('<a href="https://example.com/issues/123">Issue</a>')
    expect(el.innerHTML).toContain("<strong>Done</strong>")

    renderer.render(el, complete)
    expect(el.innerHTML).toContain("<h2>Progress</h2>")
    expect(el.classList.remove).not.toHaveBeenCalled()
  })

  it("renders an open code fence and closes it as more chunks arrive", () => {
    const { renderer, element } = harness()
    const el = element()
    renderer.render(el, "```abap\nWRITE 'demo'.")
    expect(el.innerHTML).toContain('<code class="language-abap">')
    expect(el.innerHTML).toContain("WRITE &#39;demo&#39;.")
    renderer.render(el, "```abap\nWRITE 'demo'.\n```\n\n**Done**")
    expect(el.innerHTML).toContain("<strong>Done</strong>")
    renderer.render(el, "```abap\n\n```")
    expect(el.innerHTML).not.toContain("<pre>")
  })

  it("does not overwrite finalized text with an older queued chunk", () => {
    const { renderer, element, frames } = harness()
    const el = element()
    renderer.schedule(el, "**partial")
    renderer.render(el, "**complete**")
    frames.shift()!()
    expect(el.innerHTML).toContain("<strong>complete</strong>")
  })

  it("ignores detached messages after a chat reset", () => {
    const { renderer, element, frames } = harness()
    const old = element()
    const current = element()
    renderer.schedule(old, "old session")
    old.isConnected = false
    renderer.schedule(current, "**new session**")
    frames.shift()!()
    expect(old.innerHTML).toBe("")
    expect(current.innerHTML).toContain("<strong>new session</strong>")
  })

  it("escapes raw HTML and rejects executable links", () => {
    const { renderer, element } = harness()
    const el = element()
    renderer.render(el, '<img src=x onerror="alert(1)">\n\n[bad](javascript:alert%281%29)')
    expect(el.innerHTML).not.toContain("<img")
    expect(el.innerHTML).not.toContain('href="javascript:')
    expect(el.innerHTML).toContain("&lt;img")
    expect(el.innerHTML).toContain("bad")
  })
})
