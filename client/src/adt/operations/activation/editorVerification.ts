import type { ADTClient } from "abap-adt-api"
import type { AbapObject } from "abapobject"
import { Uri, workspace } from "vscode"
import { caughtToString } from "../../../lib"
import { sameSource, verifyInactiveSource } from "../../../services/inactiveSourceVerification"
import { inactiveObjectRecords } from "./adtActivationApi"
import { logActivation } from "./activationMessages"
import { objectsOf } from "./relatedInactive"
import { listedMethods, markMethods, unlistedMethods } from "./unlistedMethods"

export const sourceMismatchSummary = (name: string) =>
  `The source of ${name} in SAP doesn't match the expected saved source. Review the editor and SAP source before retrying activation.`

export const stillInactiveSummary = (name: string) =>
  `SAP reported a successful activation, but ${name} is still inactive. Activate it from "Load unactivated objects", or check it in SAP GUI.`

/** Opt-in verification must not silently activate unverified source. */
export async function sourceDiffers(object: AbapObject, editorSource: string) {
  if (!object.canBeWritten) return false
  try {
    await object.loadStructure(true)
    if (sameSource(await object.read(), editorSource)) return false
    logActivation(`The SAP source of ${object.name} differs from the editor, activation skipped`)
    return true
  } catch (error) {
    logActivation(`Could not compare ${object.name} with SAP: ${caughtToString(error)}`)
    throw new Error(`Could not verify the saved source of ${object.name}. Retry activation.`)
  }
}

/** Keep the pre-activation snapshot: recovery must never substitute a later version. */
export async function unlistedChangedMethods(client: ADTClient, object: AbapObject) {
  const clas = object.lockObject
  if (clas.type !== "CLAS/OC") return undefined
  const sourcePath = `${clas.path}/source/main`
  try {
    const reader = client.statelessClone
    const [active, inactive, records] = await Promise.all([
      reader.getObjectSource(sourcePath, { version: "active" }),
      reader.getObjectSource(sourcePath, { version: "inactive" }),
      inactiveObjectRecords(client)
    ])
    const methods = unlistedMethods(active, inactive, objectsOf(records), clas.path)
    if (methods.length)
      logActivation(`${clas.name}: SAP did not list changed methods ${methods.join(", ")}`)
    return { methods, source: inactive }
  } catch (error) {
    logActivation(`Could not compare the methods of ${clas.name}: ${caughtToString(error)}`)
    throw new Error(`Could not verify the methods of ${clas.name}. Retry activation.`)
  }
}

export async function listedAmong(client: ADTClient, clas: AbapObject, methods: string[]) {
  const listed = listedMethods(objectsOf(await inactiveObjectRecords(client)), clas.path)
  return methods.filter(method => listed.includes(method))
}

/** SAP only relists method includes it rewrites. Verify both temporary and restored writes. */
export async function relistMethods(
  client: ADTClient,
  clas: AbapObject,
  uri: Uri,
  methods: string[],
  source: string
) {
  const read = () =>
    client.statelessClone.getObjectSource(`${clas.path}/source/main`, {
      version: "inactive"
    })
  if (!sameSource(await read(), source))
    throw new Error(
      `The source of ${clas.name} changed during activation. Recovery stopped; review it before retrying.`
    )
  const marked = markMethods(source, methods)
  await workspace.fs.writeFile(uri, Buffer.from(marked))
  // File writes can be cancelled by transport selection without throwing.
  await verifyInactiveSource(read, marked, source)
  await workspace.fs.writeFile(uri, Buffer.from(source))
  await verifyInactiveSource(read, source, marked)
  const listed = await listedAmong(client, clas, methods)
  const missing = methods.filter(method => !listed.includes(method))
  if (missing.length) logActivation(`${clas.name}: still not listed: ${missing.join(", ")}`)
  return !missing.length
}
