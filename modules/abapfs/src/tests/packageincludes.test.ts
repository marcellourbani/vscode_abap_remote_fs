import { type Node, type NodeStructure } from "abap-adt-api"
import { type AbapFsService } from "../AFsService"
import { isAbapFile } from "../abapFile"
import { createRoot } from "../root"

const INCLUDES = "/$TMP/Source Code Library/Includes"

const include = (name: string): Node => ({
  OBJECT_TYPE: "PROG/I",
  OBJECT_NAME: name,
  OBJECT_URI: `/sap/bc/adt/programs/includes/${name.toLowerCase()}`,
  EXPANDABLE: "",
  TECH_NAME: name,
  OBJECT_VIT_URI: ""
})

const listing = (...nodes: Node[]): NodeStructure => ({
  nodes,
  categories: [{ CATEGORY: "source_library", CATEGORY_LABEL: "Source Code Library" }],
  objectTypes: [
    {
      OBJECT_TYPE: "PROG/I",
      CATEGORY_TAG: "source_library",
      OBJECT_TYPE_LABEL: "Includes",
      NODE_ID: "000002"
    }
  ]
})

const createService = (listed: Node[], includes: Node[]) =>
  ({
    user: "ME",
    nodeContents: vi.fn(async (_type: string, name: string) =>
      name === "$TMP" ? listing(...listed) : listing()
    ),
    packageIncludes: vi.fn(async (name: string) => (name === "$TMP" ? includes : []))
  }) as unknown as AbapFsService

describe("package listing", () => {
  test("shows includes SAP's node structure leaves out in the includes folder", async () => {
    const old = include("ZOLD")
    const root = createRoot("dev", createService([old], [old, include("ZNEW")]))

    const file = await root.getNodeAsync(`${INCLUDES}/ZNEW.prog.abap`)

    expect(isAbapFile(file) && file.object.name).toBe("ZNEW")
    const includes = [...root.expandPath()].filter(i => isAbapFile(i.file))
    expect(includes.map(i => i.path)).toEqual([
      `${INCLUDES}/ZOLD.prog.abap`,
      `${INCLUDES}/ZNEW.prog.abap`
    ])
  })
})
