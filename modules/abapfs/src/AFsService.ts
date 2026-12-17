import { AOService, type AbapObjectService } from "abapobject"
import { type PathStep, type AdtLock, session_types } from "abap-adt-api"

export interface AbapFsService extends AbapObjectService {
  objectPath: (path: string) => Promise<PathStep[]>
  lock(path: string): Promise<AdtLock>
  unlock(path: string, lockHandle: string): Promise<string>
  readonly sessionType: session_types
  dropSession: () => Promise<void>
  login: (resetSession?: boolean) => Promise<void>
  readonly user: string
}

export class AFsService extends AOService implements AbapFsService {
  private sessionGeneration = 0

  objectPath(path: string) {
    return this.client.statelessClone.findObjectPath(path)
  }
  async lock(path: string) {
    const generation = this.sessionGeneration
    const oldstateful = this.client.stateful
    this.client.stateful = session_types.stateful
    try {
      return await this.client.lock(path)
    } catch (error) {
      if (generation === this.sessionGeneration && this.client.stateful === session_types.stateful)
        this.client.stateful = oldstateful
      throw error
    }
  }

  async unlock(path: string, lockHandle: string) {
    const generation = this.sessionGeneration
    const oldstateful = this.client.stateful
    this.client.stateful = session_types.stateful
    try {
      return await this.client.unLock(path, lockHandle)
    } catch (error) {
      if (generation === this.sessionGeneration && this.client.stateful === session_types.stateful)
        this.client.stateful = oldstateful
      throw error
    }
  }

  get sessionType() {
    return this.client.stateful
  }

  get user() {
    return this.client.username
  }

  login(resetSession = false) {
    if (resetSession) {
      this.sessionGeneration++
      this.client.stateful = session_types.stateless
    }
    return this.client.login()
  }

  dropSession() {
    return this.client.dropSession()
  }
}
