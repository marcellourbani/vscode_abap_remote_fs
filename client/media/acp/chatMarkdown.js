// One renderer for live chunks, replayed sessions and restored webview state.
function createChatMarkdownRenderer(marked, onRender) {
  const escapeHtml = text =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
  const renderer = new marked.Renderer()
  const renderCode = renderer.code
  const renderLink = renderer.link
  // Marked installs these overrides on its own renderer; preserve that parser context.
  renderer.code = function (token) {
    return token.text.trim() ? renderCode.call(this, token) : ""
  }
  // Agent output is Markdown, not trusted webview markup.
  renderer.html = token => escapeHtml(token.text)
  renderer.link = function (token) {
    try {
      const url = new URL(token.href)
      if (!["http:", "https:", "mailto:"].includes(url.protocol)) return escapeHtml(token.text)
    } catch {
      return escapeHtml(token.text)
    }
    return renderLink.call(this, token)
  }
  const parser = new marked.Marked({ breaks: true, gfm: true, renderer })
  const pending = new Map()
  let frame = null

  function render(element, text) {
    pending.delete(element)
    try {
      element.innerHTML = parser.parse(text)
      element.classList.add("md-rendered")
    } catch {
      element.classList.remove("md-rendered")
      element.textContent = text
    }
  }

  function flush() {
    frame = null
    for (const [element, text] of pending) {
      if (element.isConnected) render(element, text)
    }
    pending.clear()
    onRender()
  }

  return {
    render,
    schedule(element, text) {
      pending.set(element, text)
      if (frame === null) frame = requestAnimationFrame(flush)
    }
  }
}
