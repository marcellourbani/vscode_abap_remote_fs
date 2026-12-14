import * as vscode from "vscode"
import { tmpdir } from "node:os"
import { randomUUID } from "node:crypto"
import { ADTSCHEME } from "../../../adt/conections"

export interface ChatAttachment {
  id: string
  name: string
  uri?: string
  preview?: string
  textPreview?: string
}

const TEXT_FILE =
  /\.(?:abap|bdef|c|cc|cfg|conf|cpp|cs|css|csv|ddls|diff|go|h|hpp|html|ini|java|js|json|jsonc|jsx|kt|log|lua|md|mdx|mjs|patch|php|properties|ps1|py|rb|rs|sh|sql|swift|toml|ts|tsx|txt|vue|xml|yaml|yml)$/i
const TEXT_PREVIEW_LENGTH = 4000

/** Read a bounded, plain-text preview without opening an editor or creating a copy. */
export async function loadFileAttachmentPreview(
  uri: vscode.Uri
): Promise<Pick<ChatAttachment, "preview" | "textPreview"> | undefined> {
  const image = /\.(png|jpe?g|gif|webp)$/i.exec(uri.path)?.[1].toLowerCase()
  if (!image && !TEXT_FILE.test(uri.path)) return
  const limit = image ? 5 * 1024 * 1024 : 256 * 1024
  const document =
    !image &&
    vscode.workspace.textDocuments.find(
      doc => !doc.isClosed && doc.uri.toString() === uri.toString()
    )
  let text: string
  if (document) {
    // Prefer current unsaved text, without loading the entire document into the transcript.
    text = document.getText(new vscode.Range(0, 0, 80, 0)).slice(0, TEXT_PREVIEW_LENGTH)
  } else {
    if ((await vscode.workspace.fs.stat(uri)).size > limit) return
    const bytes = await vscode.workspace.fs.readFile(uri)
    if (bytes.byteLength > limit) return
    if (image) {
      return {
        preview: `data:image/${image === "jpg" ? "jpeg" : image};base64,${Buffer.from(bytes).toString("base64")}`
      }
    }
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  }
  if (text.includes("\0")) return
  return { textPreview: text.split(/\r?\n/).slice(0, 80).join("\n").slice(0, TEXT_PREVIEW_LENGTH) }
}

const IMAGE_DATA = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/

/** Only raster images can be previewed or materialized; never execute a supplied URI. */
export class ChatAttachmentOpener {
  private directory?: vscode.Uri

  async open(attachment: ChatAttachment): Promise<void> {
    if (attachment.uri) {
      const uri = vscode.Uri.parse(attachment.uri)
      if (!["file", ADTSCHEME].includes(uri.scheme)) throw new Error("Unsupported attachment URI.")
      await vscode.commands.executeCommand("vscode.open", uri)
      return
    }
    const match =
      typeof attachment.preview === "string" && attachment.preview.length <= 7 * 1024 * 1024
        ? IMAGE_DATA.exec(attachment.preview)
        : null
    if (!match) throw new Error("This attachment has no file to open.")
    this.directory ??= vscode.Uri.joinPath(vscode.Uri.file(tmpdir()), `abapfs-chat-${randomUUID()}`)
    await vscode.workspace.fs.createDirectory(this.directory)
    const uri = vscode.Uri.joinPath(this.directory, `${randomUUID()}.${match[1]}`)
    await vscode.workspace.fs.writeFile(uri, Buffer.from(match[2], "base64"))
    await vscode.commands.executeCommand("vscode.open", uri)
  }

  dispose(): void {
    if (this.directory)
      void vscode.workspace.fs.delete(this.directory, { recursive: true }).then(undefined, () => {})
  }
}

export const CHAT_ATTACHMENTS_SCRIPT = `
    function renderSentAttachments(parent, attachments) {
      if (!Array.isArray(attachments) || !attachments.length) return;
      const row = document.createElement('div');
      row.className = 'sent-attachments';
      for (const attachment of attachments) {
        row.appendChild(createAttachmentChip(attachment));
      }
      parent.appendChild(row);
    }

    function createAttachmentChip(attachment, removable = false) {
        const wrap = document.createElement('span');
        wrap.className = removable ? 'sent-attachment composer-attachment attachment-chip' : 'sent-attachment';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = removable ? 'attachment-open attachment-chip-name' : 'attachment-chip';
        button.textContent = attachment.name;
        button.title = 'Open ' + attachment.name;
        button.disabled = !attachment.uri && !attachment.preview;
        button.addEventListener('click', () => vscode.postMessage({ type: 'openAttachment', attachment }));
        wrap.appendChild(button);
        if (typeof attachment.preview === 'string'
          && /^data:image\\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(attachment.preview)
          && attachment.preview.length <= 7 * 1024 * 1024) {
          const preview = document.createElement('img');
          preview.className = 'attachment-preview';
          preview.alt = attachment.name;
          preview.src = attachment.preview;
          wrap.appendChild(preview);
        }
        if (typeof attachment.textPreview === 'string') {
          const preview = document.createElement('pre');
          preview.className = 'attachment-preview attachment-text-preview';
          preview.textContent = attachment.textPreview.slice(0, 4000);
          wrap.appendChild(preview);
        }
        if (removable) {
          const remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'attachment-chip-remove codicon codicon-close';
          remove.title = 'Remove attachment';
          remove.setAttribute('aria-label', 'Remove ' + attachment.name);
          remove.addEventListener('click', () => vscode.postMessage({ type: 'removeAttachment', id: attachment.id }));
          wrap.appendChild(remove);
        }
        return wrap;
    }
`

export const CHAT_ATTACHMENTS_STYLES = `
    .sent-attachments { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
    .sent-attachment { position: relative; max-width: 100%; }
    .composer-attachment .attachment-open { border: 0; background: transparent; padding: 0; min-width: 0; font-size: inherit; }
    .composer-attachment .attachment-preview { left: 0; right: auto; }
    .sent-attachment button { color: inherit; font-family: inherit; cursor: pointer; }
    .sent-attachment button:focus-visible { outline: 2px solid var(--vscode-focusBorder); outline-offset: 2px; }
    .attachment-preview { display: none; position: absolute; bottom: 100%; right: 0; z-index: 100;
      max-width: min(300px, 70vw); max-height: 220px; object-fit: contain; padding: 4px;
      background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-widget-border);
      border-radius: 6px; }
    .attachment-text-preview { margin: 0; width: min(440px, 70vw); max-width: min(440px, 70vw);
      white-space: pre-wrap; overflow-wrap: anywhere; overflow: auto; text-align: left;
      color: var(--vscode-editor-foreground); font: 12px/1.5 var(--vscode-editor-font-family); }
    .sent-attachment:hover .attachment-preview, .sent-attachment:focus-within .attachment-preview { display: block; }
`
