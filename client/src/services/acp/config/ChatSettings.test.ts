import { resetVscodeFake, vscodeFake } from "../testing/vscodeFake"
import { getChatSettings, shouldNotifyCompletion } from "./ChatSettings"

vi.mock("vscode", async () => (await import("../testing/vscodeFake")).vscodeFake)

beforeEach(resetVscodeFake)

describe("shared VS Code chat preferences", () => {
  it("inherits chat defaults without writing settings", () => {
    expect(getChatSettings()).toMatchObject({ fontSize: 13, fontFamily: "", reducedMotion: "auto" })
    expect(vscodeFake.settings.update).not.toHaveBeenCalled()
  })

  it("reads fonts and current progress preferences", () => {
    vscodeFake.settings.set("chat.fontSize", 18)
    vscodeFake.settings.set("chat.fontFamily", "Example Sans")
    vscodeFake.settings.set("chat.persistentProgress", "draw")
    vscodeFake.settings.set("chat.persistentProgressVerbosity", "verbose")
    vscodeFake.settings.set("workbench.reduceMotion", "on")
    expect(getChatSettings()).toMatchObject({
      fontSize: 18,
      fontFamily: "Example Sans",
      thinkingStyle: "expanded",
      collapseTools: false,
      reducedMotion: "on"
    })
    vscodeFake.settings.set("chat.persistentProgressVerbosity", "compact")
    expect(getChatSettings()).toMatchObject({
      thinkingStyle: "collapsedPreview",
      collapseTools: true
    })
  })

  it("supports legacy reasoning settings when persistent progress is off", () => {
    vscodeFake.settings.set("chat.agent.thinkingStyle", "collapsed")
    vscodeFake.settings.set("chat.agent.thinking.collapsedTools", "off")
    vscodeFake.settings.set("chat.tools.autoExpandFailures", false)
    expect(getChatSettings()).toMatchObject({
      thinkingStyle: "collapsed",
      collapseTools: false,
      autoExpandFailures: false
    })
  })

  it.each([NaN, Infinity, 0, 101, "18", null])("rejects invalid font size %s", value => {
    vscodeFake.settings.set("chat.fontSize", value)
    expect(getChatSettings().fontSize).toBe(13)
  })

  it.each([
    [true, true, false],
    [true, false, true],
    [false, true, true],
    [false, false, true]
  ])("default completion policy: window=%s visible=%s -> %s", (focused, visible, expected) => {
    expect(shouldNotifyCompletion(focused, visible)).toBe(expected)
  })

  it("honors always and off regardless of visibility", () => {
    vscodeFake.settings.set("chat.notifyWindowOnResponseReceived", "always")
    expect(shouldNotifyCompletion(true, true)).toBe(true)
    vscodeFake.settings.set("chat.notifyWindowOnResponseReceived", "off")
    expect(shouldNotifyCompletion(false, false)).toBe(false)
  })
})
