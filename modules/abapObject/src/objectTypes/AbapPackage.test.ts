import { mock } from "vitest-mock-extended"
import { AdtErrorException, type Node, type NodeStructure } from "abap-adt-api"
import { create } from "../creator"
import { PACKAGE, PACKAGEBASEPATH } from "../AbapObject"
import { type AbapObjectService } from "../AOService"
import { isAbapPackage } from "./AbapPackage"

const adtError = (status: number) =>
  AdtErrorException.create(status, {}, "ExceptionResourceNotFound", `HTTP ${status}`)

const include = (name: string): Node => ({
  OBJECT_TYPE: "PROG/I",
  OBJECT_NAME: name,
  OBJECT_URI: `/sap/bc/adt/programs/includes/${name.toLowerCase()}`,
  OBJECT_VIT_URI: "",
  TECH_NAME: name,
  EXPANDABLE: ""
})

const program: Node = {
  OBJECT_TYPE: "PROG/P",
  OBJECT_NAME: "ZPROG",
  OBJECT_URI: "/sap/bc/adt/programs/programs/zprog",
  OBJECT_VIT_URI: "",
  TECH_NAME: "ZPROG",
  EXPANDABLE: ""
}

const listing = (withIncludeType: boolean, ...nodes: Node[]): NodeStructure => ({
  nodes,
  categories: [{ CATEGORY: "source_library", CATEGORY_LABEL: "Biblioteca de código" }],
  objectTypes: [
    {
      OBJECT_TYPE: "PROG/P",
      CATEGORY_TAG: "source_library",
      OBJECT_TYPE_LABEL: "Programas",
      NODE_ID: "000001"
    },
    ...(withIncludeType
      ? [
          {
            OBJECT_TYPE: "PROG/I",
            CATEGORY_TAG: "source_library",
            OBJECT_TYPE_LABEL: "Includes propios",
            NODE_ID: "000002"
          }
        ]
      : [])
  ]
})

const setup = (name = "$TMP", owner?: string) => {
  const service = mock<AbapObjectService>()
  const object = create(PACKAGE, name, PACKAGEBASEPATH, true, "", undefined, "", service, owner)
  return { service, object }
}

const names = (s: NodeStructure) => s.nodes.map(n => n.OBJECT_NAME)

describe("AbapPackage", () => {
  test("is created for packages", () => {
    expect(isAbapPackage(setup().object)).toBe(true)
  })

  test("adds the includes SAP's node structure leaves out", async () => {
    const { service, object } = setup()
    service.nodeContents.mockResolvedValue(listing(true, program, include("ZOLD")))
    service.packageIncludes.mockResolvedValue([include("ZOLD"), include("ZNEW")])

    const children = await object.childComponents()

    expect(names(children)).toEqual(["ZPROG", "ZOLD", "ZNEW"])
    expect(children.objectTypes.filter(t => t.OBJECT_TYPE === "PROG/I")).toHaveLength(1)
    expect(service.packageIncludes).toHaveBeenCalledWith("$TMP", undefined)
  })

  test("matches listed includes regardless of URI case", async () => {
    const { service, object } = setup()
    const listed = { ...include("ZOLD"), OBJECT_URI: "/sap/bc/adt/programs/includes/ZOLD" }
    service.nodeContents.mockResolvedValue(listing(true, listed))
    service.packageIncludes.mockResolvedValue([include("ZOLD")])

    expect(names(await object.childComponents())).toEqual(["ZOLD"])
  })

  test("creates the includes folder in the program's category when SAP lists none", async () => {
    const { service, object } = setup()
    service.nodeContents.mockResolvedValue(listing(false, program))
    service.packageIncludes.mockResolvedValue([include("ZNEW")])

    const children = await object.childComponents()

    expect(names(children)).toEqual(["ZPROG", "ZNEW"])
    expect(children.objectTypes.find(t => t.OBJECT_TYPE === "PROG/I")).toMatchObject({
      CATEGORY_TAG: "source_library",
      OBJECT_TYPE_LABEL: "Includes"
    })
  })

  test("adds the source library category when the package has no source code", async () => {
    const { service, object } = setup()
    service.nodeContents.mockResolvedValue({ nodes: [], categories: [], objectTypes: [] })
    service.packageIncludes.mockResolvedValue([include("ZNEW")])

    const children = await object.childComponents()

    expect(names(children)).toEqual(["ZNEW"])
    expect(children.categories).toEqual([
      { CATEGORY: "source_library", CATEGORY_LABEL: "Source Code Library" }
    ])
  })

  test("passes the owner of another user's $TMP", async () => {
    const { service, object } = setup("$TMP", "OTHER")
    service.nodeContents.mockResolvedValue(listing(true))
    service.packageIncludes.mockResolvedValue([])

    await object.childComponents()

    expect(service.packageIncludes).toHaveBeenCalledWith("$TMP", "OTHER")
  })

  test.each([404, 405, 406, 415])(
    "keeps SAP's listing when the system lacks the include lookup (HTTP %i)",
    async status => {
      const { service, object } = setup()
      service.nodeContents.mockResolvedValue(listing(true, program))
      service.packageIncludes.mockRejectedValue(adtError(status))

      expect(names(await object.childComponents())).toEqual(["ZPROG"])
    }
  )

  test.each([
    ["an authentication failure", adtError(401)],
    ["a server error", adtError(500)],
    ["an unexpected error", new Error("connection reset")]
  ])("propagates %s from the include lookup", async (_, error) => {
    const { service, object } = setup()
    service.nodeContents.mockResolvedValue(listing(true, program))
    service.packageIncludes.mockRejectedValue(error)

    await expect(object.childComponents()).rejects.toBe(error)
  })

  test("does not look up includes for the system library root", async () => {
    const { service, object } = setup("")
    service.nodeContents.mockResolvedValue(listing(false))

    await object.childComponents()

    expect(service.packageIncludes).not.toHaveBeenCalled()
  })
})
