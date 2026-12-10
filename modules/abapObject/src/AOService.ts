import {
  type MainInclude,
  type AbapObjectStructure,
  type Node,
  type NodeStructure,
  ADTClient,
  type NodeParents,
  type ObjectVersion
} from "abap-adt-api"
import { fullParse, xmlArray, xmlNodeAttr } from "abap-adt-api/build/utilities"

export interface AbapObjectService {
  mainPrograms: (path: string) => Promise<MainInclude[]>
  /** Loads the object metadata
   *    As will be called way too often, we will cache it for a second
   */
  objectStructure: (
    path: string,
    refresh?: boolean,
    version?: ObjectVersion
  ) => Promise<AbapObjectStructure>
  /** invalidate structure cache
   *    to be invoked after changing operations.
   *    will happen automatically on write
   */
  invalidateStructCache: (uri: string) => void
  setObjectSource: (
    contentsPath: string,
    contents: string,
    lockId: string,
    transport: string
  ) => Promise<void>
  delete: (path: string, lockId: string, transport: string) => Promise<void>
  getObjectSource: (path: string, version?: ObjectVersion) => Promise<string>
  nodeContents: (
    type: NodeParents,
    name: string,
    owner?: string,
    parents?: number[],
    refresh?: boolean
  ) => Promise<NodeStructure>
  /** The includes of a package, as Eclipse lists them: SAP's node structure can leave out new ones */
  packageIncludes: (packageName: string, owner?: string) => Promise<Node[]>
}

const VFS_PATH = "/sap/bc/adt/repository/informationsystem/virtualfolders/contents"
const VFS_HEADERS = {
  "Content-Type": "application/vnd.sap.adt.repository.virtualfolders.request.v1+xml",
  Accept: "application/vnd.sap.adt.repository.virtualfolders.result.v1+xml"
}
const TMP = "$TMP"
const INCLUDE = "PROG/I"

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const facet = (name: string, value?: string) =>
  value
    ? `<vfs:preselection facet="${name}"><vfs:value>${escapeXml(value)}</vfs:value></vfs:preselection>`
    : ""

const includesRequest = (packageName: string, owner?: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>` +
  `<vfs:virtualFoldersRequest xmlns:vfs="http://www.sap.com/adt/ris/virtualFolders" objectSearchPattern="*">` +
  facet("group", "SOURCE_LIBRARY") +
  facet("owner", owner) +
  facet("package", packageName) +
  facet("type", "INCL") +
  `<vfs:facetorder/></vfs:virtualFoldersRequest>`

const sameName = (a = "", b = "") => a.toUpperCase() === b.toUpperCase()

/** Attributes of a vfs:object in a virtual folders result */
interface VirtualFolderObject {
  uri?: string
  vituri?: string
  name?: string
  type?: string
  package?: string
  expandable?: string
}

type PackageInclude = VirtualFolderObject & { uri: string; name: string; type: string }

const isPackageInclude = (o: VirtualFolderObject, packageName: string): o is PackageInclude =>
  !!o.uri && !!o.name && o.type === INCLUDE && sameName(o.package, packageName)

const toNode = (o: PackageInclude): Node => ({
  OBJECT_TYPE: o.type,
  OBJECT_NAME: o.name,
  OBJECT_URI: o.uri,
  OBJECT_VIT_URI: o.vituri ?? "",
  TECH_NAME: o.name,
  EXPANDABLE: o.expandable === "true" ? "X" : ""
})

const parseIncludes = (body: string, packageName: string) => {
  const parsed: unknown = fullParse(body, { parseAttributeValue: false })
  return xmlArray<unknown>(parsed, "vfs:virtualFoldersResult", "vfs:object")
    .map(node => (xmlNodeAttr(node) ?? {}) as VirtualFolderObject)
    .filter(o => isPackageInclude(o, packageName))
    .map(toNode)
}

export class AOService implements AbapObjectService {
  constructor(protected client: ADTClient) {}

  private activeStructCache = new Map<string, Promise<AbapObjectStructure>>()
  private readonly MAX_STRUCT_CACHE_SIZE = 100 // Prevent unlimited growth

  delete(path: string, lockId: string, transport: string) {
    return this.client.deleteObject(path, lockId, transport)
  }

  invalidateStructCache(uri: string) {
    this.activeStructCache.delete(uri)
  }

  mainPrograms(path: string) {
    return this.client.statelessClone.mainPrograms(path)
  }

  objectStructure(path: string, refresh = false, version?: ObjectVersion) {
    if (refresh) this.activeStructCache.delete(path)
    let structure = this.activeStructCache.get(path)
    if (!structure) {
      // Performance: Check cache size and evict oldest if needed
      if (this.activeStructCache.size >= this.MAX_STRUCT_CACHE_SIZE) {
        const oldestKey = this.activeStructCache.keys().next().value
        if (oldestKey) {
          this.activeStructCache.delete(oldestKey)
        }
      }

      structure = this.client.statelessClone.objectStructure(path, version)
      this.activeStructCache.set(path, structure)
      if (!version || version === "active")
        structure.finally(() => setTimeout(() => this.invalidateStructCache(path), 600000))
    }
    return structure
  }

  setObjectSource(contentsPath: string, contents: string, lockId: string, transport: string) {
    return this.client.setObjectSource(contentsPath, contents, lockId, transport)
  }

  getObjectSource(path: string, version?: ObjectVersion) {
    return this.client.statelessClone.getObjectSource(path, { version })
  }

  /** $TMP is per user: without a SAP user name it would list everybody's local objects */
  private tmpOwner(owner?: string) {
    const user = owner || this.client.username
    if (user && !user.includes("@")) return user.toUpperCase()
  }

  async packageIncludes(packageName: string, owner?: string) {
    const isTmp = packageName.toUpperCase() === TMP
    const tmpOwner = isTmp ? this.tmpOwner(owner) : undefined
    if (isTmp && !tmpOwner) return []
    const body = includesRequest(packageName, tmpOwner)
    const response = await this.client.statelessClone.httpClient.request(VFS_PATH, {
      method: "POST",
      headers: VFS_HEADERS,
      body
    })
    return parseIncludes(response.body, packageName)
  }

  private contentsCache = new Map<string, Promise<NodeStructure>>()
  nodeContents(
    type: NodeParents,
    name: string,
    owner?: string,
    parents?: number[],
    refresh = false
  ) {
    const key = `${type} ${name} ${owner || ""}`
    let next = this.contentsCache.get(key)
    if (!next) {
      next = this.client.statelessClone.nodeContents(type, name, owner, undefined, refresh, parents)
      this.contentsCache.set(key, next)
      next.finally(() => this.contentsCache.delete(key))
    }
    return next
  }
}
