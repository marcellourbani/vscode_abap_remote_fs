---
"vscode-abap-remote-fs": minor
---

Improve Agent Chat preferences, attachments, and conversation history.

- Respect shared VS Code chat preferences for fonts, reasoning and tool expansion, reduced motion, and response-completion notifications.
- Show attachment chips with image and text-file previews before and after sending, and reopen attached files at their original location.
- Restore saved prompt text, attachment chips, and previews when reopening conversations, keeping expanded file contents out of the displayed prompt.
- Clear stale current-file suggestions when their editor closes while preserving explicitly attached files.
- Add ABAP FS workspace context only to new conversations, not when loading or resuming history after reconnecting.
