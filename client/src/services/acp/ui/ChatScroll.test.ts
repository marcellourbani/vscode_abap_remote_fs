import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"

const template = readFileSync(
  new URL("../../../../media/acp/chatView.html", import.meta.url),
  "utf8"
)
const source = template.slice(
  template.indexOf("    function createChatScrollController("),
  template.indexOf("    const chatScroll =")
)

function harness() {
  let onScroll = () => {}
  let onResize = () => {}
  let top = 600
  const frames: Array<() => void> = []
  const element = {
    clientHeight: 400,
    scrollHeight: 1000,
    get scrollTop() {
      return top
    },
    set scrollTop(value: number) {
      top = Math.max(0, Math.min(value, this.scrollHeight - this.clientHeight))
    },
    addEventListener(_event: string, listener: () => void) {
      onScroll = listener
    }
  }
  const controller = runInNewContext(`${source}; createChatScrollController(element)`, {
    element,
    requestAnimationFrame: (fn: () => void) => frames.push(fn),
    ResizeObserver: class {
      constructor(callback: () => void) {
        onResize = callback
      }
      observe() {}
    }
  }) as { scrollToBottom(): void }
  return {
    element,
    controller,
    scroll: () => onScroll(),
    resize: () => onResize(),
    frame: () => frames.splice(0).forEach(fn => fn())
  }
}

describe("ACP chat bottom following", () => {
  it("shows the whole sent prompt after composer and progress-row layout changes", () => {
    const h = harness()
    h.element.scrollHeight += 80
    h.controller.scrollToBottom()
    expect(h.element.scrollTop).toBe(680)
    h.element.clientHeight -= 30
    h.resize()
    h.scroll()
    h.frame()
    expect(h.element.scrollTop).toBe(710)
    // Clearing a multiline composer gives some height back to the transcript.
    h.element.clientHeight += 100
    h.resize()
    h.frame()
    expect(h.element.scrollTop).toBe(610)
  })

  it("catches layout changes that happen after the immediate scroll", () => {
    const h = harness()
    h.controller.scrollToBottom()
    h.element.clientHeight -= 50
    h.frame()
    expect(h.element.scrollTop).toBe(650)
  })

  it("does not scroll a reader down when they submit a prompt while scrolled up", () => {
    const h = harness()
    h.element.scrollTop = 250
    h.scroll()
    h.element.scrollHeight += 120
    h.controller.scrollToBottom()
    h.element.clientHeight -= 30
    h.resize()
    h.frame()
    expect(h.element.scrollTop).toBe(250)
  })

  it("respects scrolling up before a pending layout-follow frame", () => {
    const h = harness()
    h.controller.scrollToBottom()
    h.element.scrollTop = 250
    h.scroll()
    h.frame()
    expect(h.element.scrollTop).toBe(250)
  })

  it("resumes following when the reader returns to the bottom", () => {
    const h = harness()
    h.element.scrollTop = 250
    h.scroll()
    h.element.scrollTop = 600
    h.scroll()
    h.element.scrollHeight += 100
    h.controller.scrollToBottom()
    h.frame()
    expect(h.element.scrollTop).toBe(700)
  })

  it("does not mistake a content-growth scroll event for the reader scrolling up", () => {
    const h = harness()
    h.element.scrollHeight += 100
    h.scroll()
    h.frame()
    expect(h.element.scrollTop).toBe(700)
  })
})
