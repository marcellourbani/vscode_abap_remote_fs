/**
 * MCP Server for ABAP FS - Exposes tools via Model Context Protocol
 *
 * This dynamically wraps all VS Code Language Model tools registered by ABAP FS
 * and exposes them as MCP tools for external AI clients (Cursor, Claude Desktop, etc.)
 *
 * One endpoint serves both protocol eras:
 * - 2025-era clients open a session with `initialize` (stateful Streamable HTTP)
 * - 2026-07-28 clients use `server/discover` and stateless per-request envelopes
 *
 * Usage in other AI tools config:
 * {
 *   "mcpServers": {
 *     "abap-fs": {
 *       "url": "http://localhost:<port>/mcp"
 *     }
 *   }
 * }
 */

import * as vscode from "vscode"
import * as http from "http"
import {
  createMcpHandler,
  isInitializeRequest,
  isJsonContentType,
  isLegacyRequest,
  type McpHttpHandler
} from "@modelcontextprotocol/server"
import type { SkillCatalog } from "@modelcontextprotocol/server/ext/skills"
import {
  NodeStreamableHTTPServerTransport,
  toNodeHandler,
  toWebRequest,
  type NodeMcpRequestHandler
} from "@modelcontextprotocol/node"
import { randomUUID } from "crypto"
import { log } from "../lib"
import { isSkillEnabled, loadMcpSkills, mcpSkillsRoot } from "./mcpSkills"
import { createMcpServer } from "./mcpTools"
import { funWindow as window } from "./funMessenger"
// ============================================================================
// TYPES
// ============================================================================

interface ModernLeg {
  handler: McpHttpHandler
  serve: NodeMcpRequestHandler
}

interface McpServerState {
  httpServer: http.Server | null
  isRunning: boolean
  port: number
  skills: SkillCatalog | undefined
  modern: ModernLeg | undefined
  skillSettingsListener: vscode.Disposable | undefined
}

// Map to store transports by session ID
const transports: { [sessionId: string]: NodeStreamableHTTPServerTransport } = {}

// ============================================================================
// STATE & SETTINGS
// ============================================================================

const state: McpServerState = {
  httpServer: null,
  isRunning: false,
  port: 4847,
  skills: undefined,
  modern: undefined,
  skillSettingsListener: undefined
}

/**
 * Get MCP server settings from VS Code configuration
 */
function getMcpSettings(): { autoStart: boolean; port: number; apiKey: string } {
  const config = vscode.workspace.getConfiguration("abapfs.mcpServer")
  return {
    autoStart: config.get<boolean>("autoStart", false),
    port: config.get<number>("port", 4847),
    apiKey: config.get<string>("apiKey", "")
  }
}

function persistAutoStart(enabled: boolean): void {
  const config = vscode.workspace.getConfiguration("abapfs.mcpServer")
  void config
    .update("autoStart", enabled, vscode.ConfigurationTarget.Workspace)
    .then(undefined, error => {
      log(
        `MCP server autoStart setting update failed: ${error instanceof Error ? error.message : String(error)}`
      )
    })
}

/**
 * Validate the API key from the request Authorization header.
 * Returns true if authentication passes, false otherwise.
 */
let apiKeyWarningLogged = false

export function validateApiKey(req: http.IncomingMessage): boolean {
  const settings = getMcpSettings()

  // If no API key is configured, allow access (for backwards compatibility)
  // but log a warning once per session
  if (!settings.apiKey) {
    if (!apiKeyWarningLogged) {
      log(
        "No API key configured for the MCP server. Consider configuring a random key and passing it in your MCP client. Allowing anyway.."
      )
      apiKeyWarningLogged = true
    }
    return true
  }

  const authHeader = req.headers["authorization"]
  if (!authHeader) {
    return false
  }

  // Support both "Bearer <token>" and plain "<token>" formats
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader

  // Constant-time comparison to prevent timing attacks
  if (token.length !== settings.apiKey.length) {
    return false
  }

  let result = 0
  for (let i = 0; i < token.length; i++) {
    result |= token.charCodeAt(i) ^ settings.apiKey.charCodeAt(i)
  }

  return result === 0
}

// ============================================================================
// HTTP SERVER WITH STREAMABLE HTTP TRANSPORT (Per-Session)
// ============================================================================

/**
 * Parse JSON body from incoming request
 */
async function parseJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on("data", (chunk: Buffer) => chunks.push(chunk))
    req.on("end", () => {
      try {
        const body = Buffer.concat(chunks).toString("utf8")
        resolve(body ? JSON.parse(body) : {})
      } catch (e) {
        reject(e)
      }
    })
    req.on("error", reject)
  })
}

/**
 * 2026-07-28 clients are stateless: every request gets a fresh server from the same factory.
 * Legacy traffic never reaches this leg; it keeps its sessionful transports below.
 */
function createModernLeg(): ModernLeg {
  const handler = createMcpHandler(() => createMcpServer(state.skills), {
    legacy: "reject",
    onerror: error => log(`MCP request failed: ${error.message}`)
  })
  return { handler, serve: toNodeHandler(handler) }
}

/**
 * Whether a session-less POST belongs to the 2026-07-28 era (server/discover or an
 * enveloped request), using the SDK's own classifier.
 */
async function isModernRequest(req: http.IncomingMessage, body: unknown): Promise<boolean> {
  if (!isJsonContentType(req.headers["content-type"])) return false
  return !(await isLegacyRequest(await toWebRequest(req, body), body))
}

/**
 * Follow abapfs.skills.enabledSkills live, as Copilot chat does. Sessions are told by the
 * catalog itself; stateless 2026-07-28 clients through the modern leg's notifier.
 */
function watchSkillSettings(): vscode.Disposable {
  return vscode.workspace.onDidChangeConfiguration(async event => {
    if (!event.affectsConfiguration("abapfs.skills.enabledSkills") || !state.skills) return
    try {
      const changes = await state.skills.reload()
      if (changes.listChanged) state.modern?.handler.notify.resourcesChanged()
    } catch (error) {
      log(`MCP skills reload failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  })
}

async function startHttpServer(extensionPath: string): Promise<void> {
  if (state.isRunning) {
    return
  }

  // Get configured port from settings
  const settings = getMcpSettings()
  state.port = settings.port
  state.skills = await loadMcpSkills(mcpSkillsRoot(extensionPath), isSkillEnabled)
  state.modern = createModernLeg()
  state.skillSettingsListener = watchSkillSettings()

  state.httpServer = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(405)
      res.end()
      return
    }

    const url = new URL(req.url || "/", `http://localhost:${state.port}`)

    // Health check endpoint (no auth required)
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ status: "ok", server: "abap-fs-mcp" }))
      return
    }

    // Authentication check for all other endpoints
    if (!validateApiKey(req)) {
      res.writeHead(401, { "Content-Type": "application/json" })
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          error: {
            code: -32001,
            message:
              "Unauthorized: Invalid or missing API key. Set the API key in the Authorization header (Bearer <token>)."
          },
          id: null
        })
      )
      return
    }

    // MCP endpoint - handles all MCP protocol messages
    if (url.pathname === "/mcp") {
      const sessionId = req.headers["mcp-session-id"] as string | undefined

      // Handle POST requests (JSON-RPC messages)
      if (req.method === "POST") {
        try {
          const body = await parseJsonBody(req)

          let transport: NodeStreamableHTTPServerTransport

          if (sessionId && transports[sessionId]) {
            // Reuse existing transport for this session
            transport = transports[sessionId]
          } else if (!sessionId && isInitializeRequest(body)) {
            // New initialization request - create new transport and server
            transport = new NodeStreamableHTTPServerTransport({
              sessionIdGenerator: () => randomUUID(),
              onsessioninitialized: (newSessionId: string) => {
                transports[newSessionId] = transport
              }
            })

            // Clean up on close
            transport.onclose = () => {
              const sid = transport.sessionId
              if (sid && transports[sid]) {
                delete transports[sid]
              }
            }

            // Create a new MCP server instance and connect it to this transport
            const server = createMcpServer(state.skills)
            await server.connect(transport)

            // Handle the initialization request
            await transport.handleRequest(req, res, body)
            return
          } else if (!sessionId && state.modern && (await isModernRequest(req, body))) {
            await state.modern.serve(req, res, body)
            return
          } else {
            // Invalid request - no session ID and not an initialization request
            res.writeHead(400, { "Content-Type": "application/json" })
            res.end(
              JSON.stringify({
                jsonrpc: "2.0",
                error: {
                  code: -32000,
                  message: "Bad Request: No valid session ID provided"
                },
                id: null
              })
            )
            return
          }

          // Handle the request with existing transport
          await transport.handleRequest(req, res, body)
        } catch {
          if (!res.headersSent) {
            res.writeHead(500, { "Content-Type": "application/json" })
            res.end(
              JSON.stringify({
                jsonrpc: "2.0",
                error: { code: -32603, message: "Internal server error" },
                id: null
              })
            )
          }
        }
        return
      }

      // Handle GET requests for SSE streams
      if (req.method === "GET") {
        if (!sessionId || !transports[sessionId]) {
          res.writeHead(400, { "Content-Type": "application/json" })
          res.end(JSON.stringify({ error: "Invalid or missing session ID" }))
          return
        }
        const transport = transports[sessionId]
        await transport.handleRequest(req, res)
        return
      }

      // Handle DELETE requests for session termination
      if (req.method === "DELETE") {
        if (!sessionId || !transports[sessionId]) {
          res.writeHead(400, { "Content-Type": "application/json" })
          res.end(JSON.stringify({ error: "Invalid or missing session ID" }))
          return
        }
        const transport = transports[sessionId]
        await transport.handleRequest(req, res)
        return
      }
    }

    // Root endpoint with info
    if (url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "application/json" })
      res.end(
        JSON.stringify({
          name: "ABAP FS MCP Server",
          version: "1.0.0",
          description: "MCP server exposing ABAP FS tools for external AI clients",
          endpoints: {
            mcp: "/mcp - Streamable HTTP endpoint for MCP connection",
            health: "/health - Health check endpoint"
          },
          usage: {
            cursor: `Add to MCP config: { "url": "http://localhost:${state.port}/mcp" }`
          },
          activeSessions: Object.keys(transports).length
        })
      )
      return
    }

    // 404 for unknown routes
    res.writeHead(404, { "Content-Type": "application/json" })
    res.end(JSON.stringify({ error: "Not found" }))
  })

  // Try to start the server, incrementing port if busy
  const startWithRetry = (port: number, maxRetries: number = 10): Promise<number> => {
    return new Promise((resolve, reject) => {
      state.httpServer!.once("error", (err: NodeJS.ErrnoException) => {
        if (err.code === "EADDRINUSE" && maxRetries > 0) {
          resolve(startWithRetry(port + 1, maxRetries - 1))
        } else {
          reject(err)
        }
      })

      state.httpServer!.listen(port, "127.0.0.1", () => {
        resolve(port)
      })
    })
  }

  try {
    const actualPort = await startWithRetry(state.port)
    state.port = actualPort
    state.isRunning = true

    // Show notification to user
    window.showInformationMessage(
      `🔌 ABAP MCP Server running on port ${actualPort}. External AI clients can connect to http://localhost:${actualPort}/mcp`
    )
  } catch (error) {
    throw error
  }
}

function stopServer(): void {
  // Close all active transports
  for (const sessionId of Object.keys(transports)) {
    try {
      transports[sessionId].close()
      delete transports[sessionId]
    } catch {
      // Ignore errors during cleanup
    }
  }

  if (state.httpServer) {
    state.httpServer.close()
    state.httpServer = null
  }
  void state.modern?.handler.close()
  state.skillSettingsListener?.dispose()
  state.modern = undefined
  state.skillSettingsListener = undefined
  state.isRunning = false
  state.skills = undefined
}

// ============================================================================
// PUBLIC API
// ============================================================================

/**
 * Initialize and start the MCP server based on settings
 * Call this from extension.ts during activation
 */

const MCP_COPILOT_DISMISSED_KEY = "abapfs.mcpServer.copilotPromptDismissed"

/**
 * Start MCP server via command. Shows Copilot warning if applicable.
 * Returns the server status (actual port and URL) on every path.
 */
export async function startMcpServerCommand(
  context: vscode.ExtensionContext
): Promise<McpServerStatus> {
  if (state.isRunning) {
    window.showInformationMessage(`MCP Server is already running on port ${state.port}.`)
    return getMcpServerStatus()
  }

  // One-time check: if LLM models are available (Copilot active), user may not need MCP
  const dismissed = context.globalState.get<boolean>(MCP_COPILOT_DISMISSED_KEY)
  if (!dismissed) {
    let hasModels = false
    try {
      const models = await vscode.lm.selectChatModels({})
      hasModels = models.length > 0
    } catch {
      // No models available — user likely needs MCP for external AI clients
    }

    if (hasModels) {
      const selection = await vscode.window.showQuickPick(
        [
          {
            label: "$(rocket) Start MCP Anyway",
            description: "I use Cursor/Claude/other external AI tools",
            value: "start"
          },
          {
            label: "$(x) Don't Start",
            description: "I only use GitHub Copilot — don't need MCP",
            value: "disable"
          }
        ],
        {
          placeHolder:
            "Github Copilot AI models detected. MCP server is for external AI tools — do you still need it?",
          ignoreFocusOut: true
        }
      )

      if (!selection || selection.value === "disable") {
        await context.globalState.update(MCP_COPILOT_DISMISSED_KEY, true)
        persistAutoStart(false)
        log("🔌 MCP Server disabled by user — Copilot provides native tool access")
        return getMcpServerStatus()
      }
      // "start" selected
      await context.globalState.update(MCP_COPILOT_DISMISSED_KEY, true)
    }
  }

  // Persist autoStart so MCP starts automatically on next VS Code launch
  if (vscode.workspace.workspaceFolders?.length) {
    persistAutoStart(true)
  } else {
    window.showInformationMessage(
      "MCP Server started for this session. Open a workspace/folder and start MCP to persist this setting in that workspace across restarts."
    )
  }

  try {
    await startHttpServer(context.extensionPath)
    context.subscriptions.push({
      dispose: () => {
        stopServer()
      }
    })
  } catch (error) {
    window.showWarningMessage(
      `MCP Server failed to start: ${error instanceof Error ? error.message : String(error)}`
    )
  }
  return getMcpServerStatus()
}

export async function initializeMcpServer(context: vscode.ExtensionContext): Promise<void> {
  const settings = getMcpSettings()

  if (!settings.autoStart) {
    return // Don't start if autoStart is disabled
  }

  // On autoStart, reuse the same logic (modal + start)
  await startMcpServerCommand(context)
}

export interface McpServerStatus {
  isRunning: boolean
  port: number
  url: string
}

/**
 * Get the current MCP server status
 */
export function getMcpServerStatus(): McpServerStatus {
  return {
    isRunning: state.isRunning,
    port: state.port,
    url: state.isRunning ? `http://localhost:${state.port}/mcp` : ""
  }
}
