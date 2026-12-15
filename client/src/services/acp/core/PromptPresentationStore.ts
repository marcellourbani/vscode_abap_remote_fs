import * as vscode from "vscode"
import { createHash } from "node:crypto"

import type { ChatAttachment } from "../ui/ChatAttachments"

/** UI-only data: never replay the agent's expanded context as the user's typed text. */
export interface PromptPresentation {
  text: string
  attachments: ChatAttachment[]
}

/** Large image snapshots belong on disk, not in workspaceState's Memento. */
export class PromptPresentationStore {
  private readonly cache = new Map<string, Array<PromptPresentation | null>>()

  constructor(private readonly directory: vscode.Uri) {}

  private key(agent: string, session: string): string {
    return createHash("sha256")
      .update(JSON.stringify([agent, session]))
      .digest("hex")
  }

  async load(agent: string, session: string): Promise<void> {
    const key = this.key(agent, session)
    if (this.cache.has(key)) return
    try {
      const bytes = await vscode.workspace.fs.readFile(
        vscode.Uri.joinPath(this.directory, `${key}.json`)
      )
      const data: unknown = JSON.parse(Buffer.from(bytes).toString("utf8"))
      if (!Array.isArray(data)) throw new Error("Invalid prompt presentation history")
      this.cache.set(key, data)
    } catch (error) {
      if ((error as { code?: string })?.code !== "FileNotFound") throw error
      this.cache.set(key, [])
    }
  }

  get(agent: string, session: string): Array<PromptPresentation | null> {
    return this.cache.get(this.key(agent, session)) ?? []
  }

  async record(
    agent: string,
    session: string,
    index: number,
    prompt: PromptPresentation
  ): Promise<void> {
    if (!Number.isSafeInteger(index) || index < 0 || index > 100000)
      throw new Error("Invalid prompt index")
    await this.load(agent, session)
    const key = this.key(agent, session)
    const prompts = [...this.cache.get(key)!]
    while (prompts.length <= index) prompts.push(null)
    prompts[index] = prompt
    await vscode.workspace.fs.createDirectory(this.directory)
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(this.directory, `${key}.json`),
      Buffer.from(JSON.stringify(prompts))
    )
    this.cache.set(key, prompts)
  }
}
