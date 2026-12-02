vi.mock("vscode", () => ({
  CancellationError: class CancellationError extends Error {},
  FileSystemError: {
    FileNotFound: (message: string) => new Error(`FileNotFound: ${message}`)
  },
  workspace: { workspaceFolders: undefined }
}))

vi.mock("../config", () => ({
  RemoteManager: { get: vi.fn() },
  createClient: vi.fn(),
  createAuthenticatedClient: vi.fn(),
  formatKey: (id: string) => id.toLowerCase()
}))
vi.mock("./debugger", () => ({ LogOutPendingDebuggers: vi.fn().mockReturnValue([]) }))
vi.mock("../services/sapSystemValidator", () => ({
  SapSystemValidator: {
    getInstance: vi.fn().mockReturnValue({
      validateSystemAccess: vi.fn().mockResolvedValue(undefined)
    })
  }
}))
vi.mock("../fs/LocalFsProvider", () => ({
  LocalFsProvider: { useLocalStorage: vi.fn().mockReturnValue(false) }
}))
vi.mock("../auth/browserSso", () => ({
  clearSsoCookies: vi.fn(),
  captureBrowserSsoCookies: vi.fn(),
  cancelBrowserSsoCapture: vi.fn(),
  cancelAllBrowserSsoCaptures: vi.fn()
}))
vi.mock("../lib", () => ({ log: Object.assign(vi.fn(), { debug: vi.fn() }) }))
vi.mock("abapfs", () => ({
  AFsService: class {},
  Root: class {
    constructor(readonly connId: string) {}
  }
}))

import { CancellationError, workspace } from "vscode"
import { RemoteManager, createAuthenticatedClient, createClient } from "../config"
import {
  getClient,
  getOrCreateClient,
  getOrCreateRoot,
  getRoot,
  rootIsConnected
} from "./conections"

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(done => (resolve = done))
  return { promise, resolve }
}

function fakeClient() {
  return {
    login: vi.fn().mockResolvedValue(undefined),
    statelessClone: { login: vi.fn().mockResolvedValue(undefined) }
  }
}

function configure(id: string, authMethod = "cert") {
  const manager = {
    byIdAsync: vi.fn().mockResolvedValue({
      name: id,
      url: "https://example.com",
      username: "example-user",
      authMethod
    }),
    askPassword: vi.fn(),
    savePassword: vi.fn()
  }
  vi.mocked(RemoteManager.get).mockReturnValue(manager as any)
  return manager
}

beforeEach(() => vi.clearAllMocks())

describe("lazy SAP connection initialization", () => {
  it("shares pending initialization across client clone flags and root on an unmounted system", async () => {
    const id = "example-lazy-shared"
    const manager = configure(id)
    const client = fakeClient()
    const login = deferred()
    client.login.mockReturnValueOnce(login.promise)
    vi.mocked(createAuthenticatedClient).mockResolvedValueOnce(client as any)

    expect(workspace.workspaceFolders).toBeUndefined()
    expect(rootIsConnected(id)).toBe(false)
    const cloneResult = getOrCreateClient(id.toUpperCase())
    const originalResult = getOrCreateClient(id, false)
    const rootResult = getOrCreateRoot(id)
    let completed = false
    const results = Promise.all([cloneResult, originalResult, rootResult]).then(values => {
      completed = true
      return values
    })

    await vi.waitFor(() => expect(client.login).toHaveBeenCalledOnce())
    expect(completed).toBe(false)
    expect(rootIsConnected(id)).toBe(false)
    expect(() => getClient(id)).toThrow()
    expect(() => getRoot(id)).toThrow()
    expect(manager.byIdAsync).toHaveBeenCalledOnce()
    expect(createAuthenticatedClient).toHaveBeenCalledOnce()
    expect(client.statelessClone.login).not.toHaveBeenCalled()

    login.resolve()
    const [clone, original, root] = await results
    expect(clone).toBe(client.statelessClone)
    expect(original).toBe(client)
    expect(root).toBe(getRoot(id))
    // Initializing SAP access does not mount a workspace folder.
    expect(rootIsConnected(id)).toBe(false)
    expect(client.statelessClone.login).toHaveBeenCalledOnce()

    expect(await getOrCreateClient(id)).toBe(client.statelessClone)
    expect(await getOrCreateClient(id, true)).toBe(client.statelessClone)
    expect(await getOrCreateClient(id.toUpperCase(), false)).toBe(client)
    expect(await getOrCreateRoot(id.toUpperCase())).toBe(root)
    expect(getClient(id)).toBe(client.statelessClone)
    expect(getClient(id, false)).toBe(client)
    expect(manager.byIdAsync).toHaveBeenCalledOnce()
    expect(createAuthenticatedClient).toHaveBeenCalledOnce()
    expect(client.login).toHaveBeenCalledOnce()
    expect(client.statelessClone.login).toHaveBeenCalledOnce()
  })

  it.each([
    ["authentication failure", new Error("Authentication failed: 401")],
    ["cancelled login", new CancellationError()]
  ])("does not repeat interactive initialization after %s", async (label, error) => {
    const id = label === "cancelled login" ? "example-lazy-cancel" : "example-lazy-auth"
    const manager = configure(id)
    vi.mocked(createAuthenticatedClient).mockRejectedValueOnce(error)

    const initial = await Promise.allSettled([
      getOrCreateClient(id),
      getOrCreateClient(id, false),
      getOrCreateRoot(id)
    ])
    expect(initial.map(result => result.status)).toEqual(["rejected", "rejected", "rejected"])

    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(getOrCreateClient(id)).rejects.toThrow()
      await expect(getOrCreateClient(id, false)).rejects.toThrow()
      await expect(getOrCreateRoot(id)).rejects.toThrow()
      expect(() => getClient(id)).toThrow()
    }
    expect(rootIsConnected(id)).toBe(false)
    expect(manager.byIdAsync).toHaveBeenCalledOnce()
    expect(createAuthenticatedClient).toHaveBeenCalledOnce()
    expect(createClient).not.toHaveBeenCalled()
  })

  it("does not ask for a password again after an empty password prompt", async () => {
    const id = "example-lazy-password"
    const manager = configure(id, "basic")
    manager.askPassword.mockResolvedValueOnce(undefined)

    await expect(getOrCreateClient(id)).rejects.toThrow("Can't connect without a password")
    await expect(getOrCreateClient(id, false)).rejects.toThrow("Run Connect again to retry")
    await expect(getOrCreateRoot(id)).rejects.toThrow("Run Connect again to retry")
    expect(manager.askPassword).toHaveBeenCalledOnce()
    expect(manager.byIdAsync).toHaveBeenCalledOnce()
    expect(createClient).not.toHaveBeenCalled()
    expect(createAuthenticatedClient).not.toHaveBeenCalled()
  })

  it("keeps pure getClient inspection synchronous and never starts login", () => {
    const id = "example-lazy-inspection"
    const manager = configure(id)

    for (let attempt = 0; attempt < 3; attempt++) {
      expect(() => getClient(id)).toThrow("not accessible")
      expect(() => getClient(id, true)).toThrow("not accessible")
      expect(() => getClient(id, false)).toThrow("not accessible")
    }
    expect(rootIsConnected(id)).toBe(false)
    expect(RemoteManager.get).not.toHaveBeenCalled()
    expect(manager.byIdAsync).not.toHaveBeenCalled()
    expect(manager.askPassword).not.toHaveBeenCalled()
    expect(createAuthenticatedClient).not.toHaveBeenCalled()
    expect(createClient).not.toHaveBeenCalled()
  })
})
