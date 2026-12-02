import { cache } from "../../lib"
import { type classIncludes, type Revision, type AbapObjectStructure } from "abap-adt-api"
import { getOrCreateClient, abapUri, getOrCreateRoot } from "../../adt/conections"
import { type AbapObject, isAbapClassInclude } from "abapobject"
import { Uri } from "vscode"
import { isAbapFile } from "abapfs"

export const revLabel = (rev: Revision | undefined, fallback: string) =>
  (rev && rev.version) || (rev && rev.date) || fallback

export class AbapRevisionService {
  public static get(connId: string) {
    return this.services.get(connId)
  }

  public async objRevisions(obj: AbapObject, refresh = false) {
    const cached = this.revisions.get(obj.key)
    if (cached && !refresh) return cached

    if (!obj.structure) await obj.loadStructure()
    const [include, structure] = isAbapClassInclude(obj)
      ? [obj.techName as classIncludes, obj.parent.structure]
      : [undefined, obj.structure]
    if (!structure) return []
    const revisions = await this.readRevisions(obj.key, structure, include)
    this.revisions.set(obj.key, revisions)
    return revisions
  }

  public async uriRevisions(uri: Uri, refresh: boolean) {
    if (!abapUri(uri)) return
    if (!uri.path.match(/\.abap/)) return
    const root = await getOrCreateRoot(this.connId)
    const node = await root.getNodeAsync(uri.path)
    if (!isAbapFile(node)) return
    return this.objRevisions(node.object, refresh)
  }

  private async readRevisions(
    key: string,
    structure: AbapObjectStructure,
    include?: classIncludes
  ) {
    const pending = this.pending.get(key)
    if (pending) return pending
    const prom = getOrCreateClient(this.connId).then(client => client.revisions(structure, include))
    this.pending.set(key, prom)
    try {
      return await prom
    } finally {
      this.pending.delete(key)
    }
  }

  private constructor(readonly connId: string) {}
  private revisions = new Map<string, Revision[]>()
  private pending = new Map<string, Promise<Revision[]>>()
  private static services = cache((connId: string) => new AbapRevisionService(connId))
}
