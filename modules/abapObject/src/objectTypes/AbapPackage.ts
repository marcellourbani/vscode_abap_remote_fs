import { isAdtError, isHttpError, type Node, type NodeStructure } from "abap-adt-api"
import { AbapObjectBase } from "../AbapObject"

const tag = Symbol("AbapPackage")
const INCLUDE = "PROG/I"
const PROGRAM = "PROG/P"
const SOURCE_LIBRARY = { CATEGORY: "source_library", CATEGORY_LABEL: "Source Code Library" }

/** Not found, method not allowed, not acceptable, unsupported media type: the service is missing */
const UNAVAILABLE_SERVICE = [404, 405, 406, 415]

const errorStatus = (error: unknown) => {
  if (isAdtError(error)) return error.err
  if (isHttpError(error)) return error.status
}

const isServiceUnavailable = (error: unknown) =>
  UNAVAILABLE_SERVICE.includes(errorStatus(error) ?? 0)

const sameUri = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** Folder labels come from SAP: fall back to English only when SAP lists no includes or programs */
const withIncludeType = (listing: NodeStructure): NodeStructure => {
  const { objectTypes, categories } = listing
  if (objectTypes.some(t => t.OBJECT_TYPE === INCLUDE)) return listing
  const program = objectTypes.find(t => t.OBJECT_TYPE === PROGRAM)
  const CATEGORY_TAG = program?.CATEGORY_TAG || SOURCE_LIBRARY.CATEGORY
  const includeType = {
    OBJECT_TYPE: INCLUDE,
    CATEGORY_TAG,
    OBJECT_TYPE_LABEL: "Includes",
    NODE_ID: ""
  }
  const hasCategory = categories.some(c => c.CATEGORY === CATEGORY_TAG)
  return {
    ...listing,
    objectTypes: [...objectTypes, includeType],
    categories: hasCategory ? categories : [...categories, SOURCE_LIBRARY]
  }
}

export class AbapPackage extends AbapObjectBase {
  [tag] = true

  override async childComponents(includeIncludes?: boolean): Promise<NodeStructure> {
    const listing = await super.childComponents(includeIncludes)
    const missing = await this.missingIncludes(listing)
    if (!missing.length) return listing
    const withType = withIncludeType(listing)
    return { ...withType, nodes: [...withType.nodes, ...missing] }
  }

  /** SAP's node structure can leave out new includes that Eclipse still lists */
  private async missingIncludes(listing: NodeStructure): Promise<Node[]> {
    if (!this.name) return []
    const includes = await this.packageIncludes()
    const listed = listing.nodes.map(n => n.OBJECT_URI)
    return includes.filter(i => !listed.some(uri => sameUri(uri, i.OBJECT_URI)))
  }

  /** Older systems may lack the service: the node structure is still usable without it */
  private async packageIncludes() {
    try {
      return (await this.service.packageIncludes(this.name, this.owner || undefined)) || []
    } catch (error) {
      if (isServiceUnavailable(error)) return []
      throw error
    }
  }
}

export const isAbapPackage = (x: any): x is AbapPackage => !!x?.[tag]
