import * as vscode from "vscode"

/** Adapt VS Code's preferences without registering or writing duplicate ACP settings. */
export function getChatSettings() {
  const chat = vscode.workspace.getConfiguration("chat")
  const size = chat.get<unknown>("fontSize", 13)
  const family = chat.get<unknown>("fontFamily", "default")
  const progress = chat.get<string>("persistentProgress", "off")
  const verbosity = chat.get<string>("persistentProgressVerbosity", "compact")
  const legacyStyle = chat.get<string>("agent.thinkingStyle", "collapsedPreview")
  return {
    fontSize:
      typeof size === "number" && Number.isFinite(size) && size >= 6 && size <= 100 ? size : 13,
    fontFamily: typeof family === "string" && family !== "default" ? family : "",
    thinkingStyle:
      progress !== "off"
        ? verbosity === "verbose"
          ? "expanded"
          : "collapsedPreview"
        : ["collapsed", "collapsedPreview", "fixedScrolling"].includes(legacyStyle)
          ? legacyStyle
          : "collapsedPreview",
    collapseTools:
      progress !== "off"
        ? verbosity !== "verbose"
        : chat.get<string>("agent.thinking.collapsedTools", "always") !== "off",
    autoExpandFailures: chat.get<boolean>("tools.autoExpandFailures", true) !== false,
    reducedMotion: vscode.workspace
      .getConfiguration("workbench")
      .get<string>("reduceMotion", "auto")
  }
}

export function shouldNotifyCompletion(windowFocused: boolean, chatVisible: boolean): boolean {
  const mode = vscode.workspace
    .getConfiguration("chat")
    .get<string>("notifyWindowOnResponseReceived", "windowNotFocused")
  return mode === "always" || (mode === "windowNotFocused" && (!windowFocused || !chatVisible))
}
