import { mock } from "vitest-mock-extended"
import { createRoot } from ".."
import type { AbapFsService } from ".."
import sampleNodeContents from "../testdata/nodeContents1.json"
import sampleclas from "../testdata/zcl_ca_alv.json"
import { delay } from "../lockObject"
import { Root } from "../root"
import { AdtSessionFailure } from "abap-adt-api"

const mockClient = () => {
  const client = mock<AbapFsService>()
  const locks = new Map<string, string>()
  client.nodeContents.mockReturnValueOnce(Promise.resolve(sampleNodeContents))
  client.objectStructure.mockReturnValueOnce(Promise.resolve(sampleclas))
  client.lock.mockImplementation(async function (path: string) {
    if (locks.get(path)) throw new Error("Object locked by another user")
    await delay(50)
    const LOCK_HANDLE = Math.random().toString()
    locks.set(path, LOCK_HANDLE)
    return {
      CORRNR: "",
      LOCK_HANDLE,
      CORRUSER: "",
      CORRTEXT: "",
      IS_LOCAL: "",
      IS_LINK_UP: "",
      MODIFICATION_SUPPORT: ""
    }
  })
  client.unlock.mockImplementation(async function (path, handle) {
    if (locks.get(path) !== handle) throw new Error(`Lock ID not matching`)
    await delay(50)
    locks.delete(path)
    return ""
  })
  return client
}
const curStat = (root: Root) => (path: string) => root.lockManager.lockStatus(path).status
const main = "/$TMP/Source Code Library/Classes/ZCL_CA_ALV/ZCL_CA_ALV.clas.abap"
const localdef = "/$TMP/Source Code Library/Classes/ZCL_CA_ALV/ZCL_CA_ALV.clas.locals_def.abap"

test("lock/unlock class members", async () => {
  const client = mockClient()
  const root = createRoot("MYConn", client)
  try {
    await root.lockManager.requestLock(main)
    throw new Error("lock should not be allowed until filename is resolved")
  } catch (error) {
    // expected
  }
  await root.getNodeAsync(main)
  const lock = await root.lockManager.requestLock(main)
  expect(lock.status).toBe("locked")
  expect(curStat(root)(localdef)).toBe("locked")
  const newstat = await root.lockManager.requestUnlock(main)
  expect(newstat.status).toBe("unlocked")
  expect(curStat(root)(localdef)).toBe("unlocked")
})

test("lock multiple related includes", async () => {
  const root = createRoot("MYConn", mockClient())
  await root.getNodeAsync(localdef)
  const cur = curStat(root)
  expect(cur(main)).toBe("unlocked")
  expect(cur(localdef)).toBe("unlocked")
  root.lockManager.requestLock(localdef)
  const lock = await root.lockManager.requestLock(main)
  expect(lock.status).toBe("locked")
  expect(cur(main)).toBe("locked")
  expect(cur(localdef)).toBe("locked")
})

test("an expired unlock shares one relogin and does not replay pending lock operations", async () => {
  const service = mockClient()
  const root = createRoot("MYConn", service)
  await root.getNodeAsync(main)
  await root.lockManager.requestLock(main)
  service.unlock.mockRejectedValueOnce(new AdtSessionFailure("csrf", true))
  let finishLogin!: () => void
  service.login.mockReturnValue(
    new Promise<void>(resolve => {
      finishLogin = resolve
    })
  )

  const unlock = root.lockManager.requestUnlock(main, true)
  const rejected = expect(unlock).rejects.toMatchObject({ outcome: true })
  await vi.waitFor(() => expect(service.login).toHaveBeenCalledWith(true))
  const blocked = expect(root.lockManager.requestLock(main)).rejects.toThrow("Please retry")
  const joined = expect(root.lockManager.relogin()).rejects.toThrow("Login successful")
  finishLogin()
  await Promise.all([rejected, blocked, joined])

  expect(service.login).toHaveBeenCalledOnce()
  expect(service.lock).toHaveBeenCalledOnce()
  expect(service.unlock).toHaveBeenCalledOnce()
  expect(root.lockManager.lockStatus(main).status).toBe("unlocked")
})

test("failed relogin tells the user to reconnect rather than just retry", async () => {
  const service = mockClient()
  const root = createRoot("MYConn", service)
  service.login.mockRejectedValueOnce(new Error("Login rejected"))

  await expect(root.lockManager.relogin()).rejects.toMatchObject({
    outcome: false,
    message: expect.stringContaining("Please reconnect")
  })
})
