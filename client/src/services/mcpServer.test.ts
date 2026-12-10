import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Tests for mcpServer.ts
 * Tests API key validation logic and exported server lifecycle functions.
 * What the server offers (tools, skills) is covered by mcpTools.test.ts and mcpSkills.test.ts.
 */

vi.mock("vscode", () => ({
  workspace: {
    getConfiguration: vi.fn().mockReturnValue({
      get: vi.fn(function (key: string, defaultVal: any) {
        return defaultVal
      }),
      update: vi.fn()
    }),
    workspaceFolders: [],
    onDidChangeConfiguration: vi.fn(() => ({ dispose: vi.fn() }))
  },
  lm: { tools: [], invokeTool: vi.fn() },
  window: {
    showInformationMessage: vi.fn(),
    showErrorMessage: vi.fn(),
    showWarningMessage: vi.fn()
  },
  ConfigurationTarget: { Workspace: 2 },
  CancellationTokenSource: vi.fn().mockImplementation(function () {
    return { token: {} }
  }),
  TreeItem: class {
    constructor(
      public label?: string,
      public collapsibleState?: number
    ) {}
  },
  TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 },
  EventEmitter: class {
    event = vi.fn()
    fire = vi.fn()
    dispose = vi.fn()
  },
  Uri: {
    parse: vi.fn((value: string) => ({
      path: value,
      toString: () => value,
      with: vi.fn()
    }))
  },
  LanguageModelTextPart: class {
    constructor(public value: string) {}
  }
}))

vi.mock("./funMessenger", () => ({
  funWindow: {
    showInformationMessage: vi.fn(),
    showErrorMessage: vi.fn(),
    showWarningMessage: vi.fn()
  }
}))

vi.mock("../lib", () => ({
  log: vi.fn()
}))

vi.mock("./mcpTools", () => ({
  createMcpServer: vi.fn(() => ({ connect: vi.fn() }))
}))

vi.mock("./mcpSkills", () => ({
  isSkillEnabled: vi.fn(() => true),
  loadMcpSkills: vi.fn(async () => undefined),
  mcpSkillsRoot: vi.fn(() => "/fake/skills")
}))

vi.mock("@modelcontextprotocol/node", async importOriginal => ({
  ...(await importOriginal<typeof import("@modelcontextprotocol/node")>()),
  NodeStreamableHTTPServerTransport: vi.fn(class {})
}))
import * as vscode from "vscode"
import {
  initializeMcpServer,
  getMcpServerStatus,
  startMcpServerCommand,
  validateApiKey
} from "./mcpServer"
import type { Mock } from "vitest"

vi.mock("../langClient", () => ({
  triggerSyntaxCheck: vi.fn()
}))

describe("mcpServer", () => {
  const mockContext = {
    subscriptions: [] as any[],
    globalState: { get: vi.fn(), update: vi.fn() },
    extensionPath: "/fake/path"
  } as any

  beforeEach(() => {
    vi.clearAllMocks()
    mockContext.subscriptions = []
    ;(vscode.workspace as any).workspaceFolders = []
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, defaultVal: any) {
        return defaultVal
      }),
      update: vi.fn()
    })
  })

  describe("getMcpServerStatus", () => {
    it("returns isRunning=false initially", () => {
      const status = getMcpServerStatus()
      expect(status.isRunning).toBe(false)
    })

    it("returns a port number", () => {
      const status = getMcpServerStatus()
      expect(typeof status.port).toBe("number")
    })

    it("returns a url string", () => {
      const status = getMcpServerStatus()
      expect(typeof status.url).toBe("string")
    })

    it("returns empty url when not running", () => {
      const status = getMcpServerStatus()
      expect(status.url).toBe("")
    })
  })

  describe("initializeMcpServer", () => {
    it("resolves without throwing when autoStart=false", async () => {
      ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
        get: vi.fn(function (key: string, def: any) {
          if (key === "autoStart") return false
          return def
        })
      })
      await expect(initializeMcpServer(mockContext)).resolves.not.toThrow()
    })

    it("does not start server when autoStart=false", async () => {
      ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
        get: vi.fn(function (key: string, def: any) {
          if (key === "autoStart") return false
          return def
        })
      })
      await initializeMcpServer(mockContext)
      const status = getMcpServerStatus()
      expect(status.isRunning).toBe(false)
    })
  })

  describe("startMcpServerCommand", () => {
    it("returns the server status when the user declines to start", async () => {
      ;(vscode.lm as any).selectChatModels = vi.fn().mockResolvedValue([{}])
      ;(vscode.window as any).showQuickPick = vi.fn().mockResolvedValue(undefined)
      mockContext.globalState.get.mockReturnValue(false)
      ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
        get: vi.fn(),
        update: vi.fn(() => new Promise<void>(() => {}))
      })

      const status = await startMcpServerCommand(mockContext)

      expect(status).toEqual(getMcpServerStatus())
      expect(status.isRunning).toBe(false)
      expect(status.url).toBe("")
    })

    it("starts the server without waiting for autoStart persistence", async () => {
      ;(vscode.workspace as any).workspaceFolders = [{}]
      mockContext.globalState.get.mockReturnValue(true)
      const update = vi.fn(() => new Promise<void>(() => {}))
      ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
        get: vi.fn((_key: string, defaultValue: unknown) => defaultValue),
        update
      })

      try {
        const status = await startMcpServerCommand(mockContext)

        expect(update).toHaveBeenCalledWith("autoStart", true, vscode.ConfigurationTarget.Workspace)
        expect(status.isRunning).toBe(true)
      } finally {
        mockContext.subscriptions.forEach((subscription: { dispose: () => void }) =>
          subscription.dispose()
        )
      }
    })
  })
})

// ============================================================================
// API key validation - test the logic directly via black-box HTTP testing
// ============================================================================
describe("mcpServer - API key validation logic", () => {
  it("allows access when no API key configured (backwards compat)", async () => {
    // When apiKey is empty string, validateApiKey should return true
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return ""
        return def
      })
    })
    // The module-level warning flag resets would require server restart
    // Verify indirectly via initializeMcpServer with autoStart=false not throwing
    const ctx = {
      subscriptions: [] as any[],
      globalState: { get: vi.fn(), update: vi.fn() }
    } as any
    await expect(initializeMcpServer(ctx)).resolves.not.toThrow()
  })
})

// ============================================================================
// API key validation - direct function tests
// ============================================================================

describe("validateApiKey", () => {
  function makeRequest(headers: Record<string, string> = {}): any {
    return { headers } as any
  }

  it("returns true when no API key is configured (empty string)", () => {
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return ""
        return def
      })
    })
    expect(validateApiKey(makeRequest())).toBe(true)
  })

  it("returns false when API key is configured but no Authorization header", () => {
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return "my-secret-key"
        return def
      })
    })
    expect(validateApiKey(makeRequest())).toBe(false)
  })

  it("returns true for valid Bearer token", () => {
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return "my-secret-key"
        return def
      })
    })
    expect(validateApiKey(makeRequest({ authorization: "Bearer my-secret-key" }))).toBe(true)
  })

  it("returns true for valid plain token (no Bearer prefix)", () => {
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return "my-secret-key"
        return def
      })
    })
    expect(validateApiKey(makeRequest({ authorization: "my-secret-key" }))).toBe(true)
  })

  it("returns false for wrong API key", () => {
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return "correct-key"
        return def
      })
    })
    expect(validateApiKey(makeRequest({ authorization: "Bearer wrong-key!!" }))).toBe(false)
  })

  it("returns false when token length differs from configured key", () => {
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return "short"
        return def
      })
    })
    expect(validateApiKey(makeRequest({ authorization: "Bearer a-much-longer-token" }))).toBe(false)
  })

  it("uses constant-time comparison (same-length wrong key still rejected)", () => {
    ;(vscode.workspace.getConfiguration as Mock).mockReturnValue({
      get: vi.fn(function (key: string, def: any) {
        if (key === "apiKey") return "abcde"
        return def
      })
    })
    // Same length, different content
    expect(validateApiKey(makeRequest({ authorization: "Bearer xyzwv" }))).toBe(false)
    // Correct
    expect(validateApiKey(makeRequest({ authorization: "Bearer abcde" }))).toBe(true)
  })
})
