import { type ADTClient } from "abap-adt-api"
import { AOService } from "./AOService"

const vfsObject = (name: string, pkg = "$TMP", type = "PROG/I") => {
  const uri = `/sap/bc/adt/programs/includes/${name.toLowerCase()}`
  const vituri = `/sap/bc/adt/vit/wb/object_type/progi/object_name/${name}`
  return `<vfs:object uri="${uri}" vituri="${vituri}" text="" name="${name}" package="${pkg}" type="${type}" expandable="false"><atom:link href="${uri}" rel="http://www.sap.com/adt/relations/objects" title="ADT Object Reference" xmlns:atom="http://www.w3.org/2005/Atom"/></vfs:object>`
}

const vfsResult = (...objects: string[]) =>
  `<?xml version="1.0" encoding="utf-8"?><vfs:virtualFoldersResult objectCount="${objects.length}" xmlns:vfs="http://www.sap.com/adt/ris/virtualFolders"><vfs:preselectionInfo facet="PACKAGE" hasChildrenOfSameFacet="false"/>${objects.join("")}</vfs:virtualFoldersResult>`

const setup = (body: string, username = "developer") => {
  const request = vi.fn(async () => ({ body }))
  const client = { username, statelessClone: { httpClient: { request } } }
  return { request, service: new AOService(client as unknown as ADTClient) }
}

const sentBody = (request: ReturnType<typeof vi.fn>) => (request.mock.calls[0] as any[])[1].body

describe("AOService.packageIncludes", () => {
  test("reads the includes of a package from the repository virtual folders", async () => {
    const { request, service } = setup(vfsResult(vfsObject("ZTEST_INCLUDE")))

    const nodes = await service.packageIncludes("$TMP")

    expect(nodes).toEqual([
      {
        OBJECT_TYPE: "PROG/I",
        OBJECT_NAME: "ZTEST_INCLUDE",
        OBJECT_URI: "/sap/bc/adt/programs/includes/ztest_include",
        OBJECT_VIT_URI: "/sap/bc/adt/vit/wb/object_type/progi/object_name/ZTEST_INCLUDE",
        TECH_NAME: "ZTEST_INCLUDE",
        EXPANDABLE: ""
      }
    ])
    expect((request.mock.calls[0] as any[])[0]).toBe(
      "/sap/bc/adt/repository/informationsystem/virtualfolders/contents"
    )
  })

  test("asks for the current user's objects in $TMP", async () => {
    const { request, service } = setup(vfsResult())

    await service.packageIncludes("$TMP")

    const body = sentBody(request)
    expect(body).toContain('<vfs:preselection facet="package"><vfs:value>$TMP</vfs:value>')
    expect(body).toContain('<vfs:preselection facet="type"><vfs:value>INCL</vfs:value>')
    expect(body).toContain('<vfs:preselection facet="owner"><vfs:value>DEVELOPER</vfs:value>')
  })

  test("asks for another user's $TMP when the package has an owner", async () => {
    const { request, service } = setup(vfsResult())

    await service.packageIncludes("$TMP", "other")

    expect(sentBody(request)).toContain(
      '<vfs:preselection facet="owner"><vfs:value>OTHER</vfs:value>'
    )
  })

  test("does not filter by owner in a regular package", async () => {
    const { request, service } = setup(vfsResult())

    await service.packageIncludes("ZPACKAGE")

    expect(sentBody(request)).not.toContain('facet="owner"')
  })

  test("skips $TMP when the user name is not a SAP user", async () => {
    const { request, service } = setup(vfsResult(), "someone@example.com")

    expect(await service.packageIncludes("$TMP")).toEqual([])
    expect(request).not.toHaveBeenCalled()
  })

  test("ignores objects of other packages and types", async () => {
    const { service } = setup(
      vfsResult(
        vfsObject("ZMINE"),
        vfsObject("ZSUBPKG", "ZSUB"),
        vfsObject("ZPROG", "$TMP", "PROG/P")
      )
    )

    const nodes = await service.packageIncludes("$TMP")

    expect(nodes.map(n => n.OBJECT_NAME)).toEqual(["ZMINE"])
  })

  test("escapes the package name in the request", async () => {
    const { request, service } = setup(vfsResult())

    await service.packageIncludes("Z<&>")

    expect(sentBody(request)).toContain("<vfs:value>Z&lt;&amp;&gt;</vfs:value>")
  })
})
