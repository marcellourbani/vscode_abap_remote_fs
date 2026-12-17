import { Root } from "./root"
import { LockObject, delay } from "./lockObject"
import { isAbapStat } from "./abapFile"
import { FileSystemError } from "vscode"
import { isAuthenticationFailure } from "abap-adt-api"

export class ReloginError extends Error {
  constructor(public outcome: boolean) {
    super(
      outcome
        ? "All locks dropped due to session expiry. Login successful. Please retry the operation."
        : "All locks dropped due to session expiry. Login failed. Please reconnect to SAP before retrying."
    )
  }
  static isReloginError(error: unknown): error is ReloginError {
    return !!error && error instanceof ReloginError
  }
}

export class LockManager {
  constructor(private root: Root) {}
  private fileObjects = new Map<string, string>()
  private objects = new Map<string, LockObject>()
  private sessionGeneration = 0
  private reloginPromise?: Promise<never>;

  *lockedPaths() {
    for (const [path, key] of this.fileObjects)
      if (this.objects.get(key)?.status.status !== "unlocked") yield path
  }

  lockObject(path: string) {
    const key = this.fileObjects.get(path)
    let lockObject = key && this.objects.get(key)
    if (lockObject) return lockObject

    const node = this.root.getNode(path)

    if (!isAbapStat(node)) throw FileSystemError.FileNotFound(`Can't acquire lock for ${path}`)

    const toLock = node.object.lockObject
    this.fileObjects.set(path, toLock.key)
    lockObject = this.objects.get(toLock.key)
    if (!lockObject) {
      lockObject = new LockObject(toLock, this.root.service)
      this.objects.set(toLock.key, lockObject)
    }
    return lockObject
  }

  requestLock(path: string) {
    return this.withSessionRecovery(() => this.lockObject(path).requestLock(path))
  }

  relogin(): Promise<never> {
    if (!this.reloginPromise) {
      this.sessionGeneration++
      this.dropall(true)
      this.reloginPromise = Promise.resolve()
        .then(() => this.root.service.login(true))
        .then(
          () => {
            throw new ReloginError(true)
          },
          () => {
            throw new ReloginError(false)
          }
        )
        .finally(() => {
          this.reloginPromise = undefined
        })
    }
    return this.reloginPromise
  }

  requestUnlock(path: string, immediate = false) {
    return this.withSessionRecovery(() => this.lockObject(path).requestUnlock(path, immediate))
  }

  private async withSessionRecovery<Result>(operation: () => Promise<Result>): Promise<Result> {
    if (this.reloginPromise) return this.reloginPromise
    const generation = this.sessionGeneration
    try {
      return await operation()
    } catch (error) {
      if (isAuthenticationFailure(error)) {
        if (this.reloginPromise) return this.reloginPromise
        if (generation === this.sessionGeneration) return this.relogin()
      }
      throw error
    }
  }
  dropall(expired = false) {
    this.objects.clear()
    this.fileObjects.clear()
    if (!expired) return this.root.service.dropSession()
  }

  lockStatus(path: string) {
    return this.lockObject(path).status
  }

  finalStatus(path: string) {
    return this.lockObject(path).finalStatus
  }

  /** used to restore locks after a session drop */
  async restore() {
    this.root.service.login()
    for (const obj of this.objects.values()) await obj.restore()
  }

  private noLocksOrPending() {
    for (const obj of this.objects.values()) if (obj.status.status !== "unlocked") return false
    return true
  }
}
