import { runInNewContext } from "node:vm"
import { CHAT_PREFERENCES_SCRIPT } from "./ChatPreferences"

function harness() {
  const output = { hidden: true, textContent: "Result" }
  const toggle = { setAttribute: vi.fn(), className: "", title: "" }
  const list = { classList: { remove: vi.fn() }, previousElementSibling: null }
  const element = {
    dataset: {} as Record<string, string>,
    querySelector: (selector: string) => (selector === ".tc-output" ? output : toggle),
    closest: () => list
  }
  const context = {
    document: {
      documentElement: { style: { setProperty: vi.fn(), removeProperty: vi.fn() } },
      body: { classList: { toggle: vi.fn() } },
      querySelectorAll: () => []
    },
    window: { matchMedia: () => ({ matches: false }) },
    chatMascot: { setReducedMotion: vi.fn() },
    currentToolsListEl: null,
    setToolsSummary: vi.fn()
  }
  const api = runInNewContext(
    `${CHAT_PREFERENCES_SCRIPT}; ({ applyThoughtPreference, applyToolPreference, applyChatSettings })`,
    context
  )
  return { api, context, output, toggle, element, list }
}

it("applies shared fonts safely as CSS properties and updates motion", () => {
  const h = harness()
  h.api.applyChatSettings({ fontSize: 18, fontFamily: "Example Sans", reducedMotion: "on" })
  expect(h.context.document.documentElement.style.setProperty).toHaveBeenCalledWith(
    "--acp-chat-font-family",
    "Example Sans"
  )
  expect(h.context.chatMascot.setReducedMotion).toHaveBeenCalledWith("on")
  expect(h.context.document.body.classList.toggle).toHaveBeenCalledWith("acp-reduced-motion", true)
})

it("collapses thought previews on completion and keeps verbose thoughts open", () => {
  const h = harness()
  const thought = { open: false, classList: { toggle: vi.fn() } }
  h.api.applyThoughtPreference(thought, true)
  expect(thought.open).toBe(true)
  h.api.applyThoughtPreference(thought, false)
  expect(thought.open).toBe(false)
  h.api.applyChatSettings({ thinkingStyle: "expanded" })
  h.api.applyThoughtPreference(thought, false)
  expect(thought.open).toBe(true)
})

it("expands failures and their group without hiding the error", () => {
  const h = harness()
  h.api.applyToolPreference(h.element, "failed")
  expect(h.output.hidden).toBe(false)
  expect(h.toggle.setAttribute).toHaveBeenCalledWith("aria-expanded", "true")
  expect(h.list.classList.remove).toHaveBeenCalledWith("collapsed")
})

it("preserves manually opened details on subsequent updates", () => {
  const h = harness()
  h.element.dataset.userExpanded = "true"
  h.output.hidden = false
  h.api.applyToolPreference(h.element, "completed")
  expect(h.output.hidden).toBe(false)
})

it("can disable failure expansion", () => {
  const h = harness()
  h.api.applyChatSettings({ collapseTools: true, autoExpandFailures: false })
  h.api.applyToolPreference(h.element, "failed")
  expect(h.output.hidden).toBe(true)
})
