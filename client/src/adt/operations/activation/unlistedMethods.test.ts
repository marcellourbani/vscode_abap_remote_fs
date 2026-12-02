import {
  RELIST_MARKER,
  changedMethods,
  listedMethods,
  markMethods,
  methodBodies,
  unlistedMethods
} from "./unlistedMethods"

const classUri = "/sap/bc/adt/oo/classes/zcl_test"

const classSource = (m1: string, m2: string) => `CLASS zcl_test DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS m1 RETURNING VALUE(rv) TYPE string.
    METHODS m2.
ENDCLASS.

CLASS ZCL_TEST IMPLEMENTATION.
  METHOD m1.
    ${m1}
  ENDMETHOD.

  METHOD m2.
    ${m2}
  ENDMETHOD.
ENDCLASS.`

const listedMethod = (name: string, uri = classUri) => ({
  "adtcore:name": `ZCL_TEST                      ${name}`,
  "adtcore:type": "CLAS/OM/public",
  "adtcore:uri": `${uri}/source/main#type=CLAS%2FOM;name=${name}`,
  "adtcore:parentUri": uri,
  user: "DEVELOPER",
  deleted: false
})

describe("unlistedMethods", () => {
  it("reads method implementations by upper case name", () => {
    const bodies = methodBodies(classSource("rv = 'a'.", "RETURN."))

    expect([...bodies.keys()]).toEqual(["M1", "M2"])
    expect(bodies.get("M1")?.trim()).toBe("rv = 'a'.")
  })

  it("does not take method declarations for implementations", () => {
    expect(methodBodies("CLASS-METHODS m1.\nMETHODS m2.").size).toBe(0)
  })

  it("ignores horizontal formatting outside literals, but not literal changes", () => {
    const active = classSource("rv = 'a'.", "RETURN.")
    const reformatted = active.replace("    rv = 'a'.", "rv   =   'a'.")

    expect(changedMethods(active, reformatted)).toEqual([])
    expect(changedMethods(active, classSource("rv = 'A'.", "RETURN."))).toEqual(["M1"])
  })

  it("reports a changed method that SAP did not list as inactive", () => {
    const active = classSource("rv = 'v3'.", "RETURN.")
    const inactive = classSource("rv = 'v4'.", "RETURN.")

    expect(unlistedMethods(active, inactive, [], classUri)).toEqual(["M1"])
  })

  it("accepts changed methods that are in the inactive list", () => {
    const active = classSource("rv = 'v3'.", "RETURN.")
    const inactive = classSource("rv = 'v4'.", "rv = 'x'.")

    expect(unlistedMethods(active, inactive, [listedMethod("M1")], classUri)).toEqual(["M2"])
  })

  it("only accepts list entries of the same class", () => {
    const active = classSource("rv = 'v3'.", "RETURN.")
    const inactive = classSource("rv = 'v4'.", "RETURN.")
    const otherClass = listedMethod("M1", "/sap/bc/adt/oo/classes/zcl_other")

    expect(unlistedMethods(active, inactive, [otherClass], classUri)).toEqual(["M1"])
  })

  it("reports new methods that are not listed", () => {
    const active = classSource("rv = 'a'.", "RETURN.").replace(
      /  METHOD m2\.[\s\S]*?ENDMETHOD\./,
      ""
    )
    const inactive = classSource("rv = 'a'.", "RETURN.")

    expect(unlistedMethods(active, inactive, [], classUri)).toEqual(["M2"])
  })

  it("lists the methods of the class from the inactive objects", () => {
    const objects = [listedMethod("M2"), listedMethod("M1", "/sap/bc/adt/oo/classes/zcl_other")]

    expect(listedMethods(objects, classUri)).toEqual(["M2"])
  })

  it("marks only the given methods, before their ENDMETHOD", () => {
    const source = classSource("rv = 'a'.", "RETURN.").replace(/\n/g, "\r\n")

    const marked = markMethods(source, ["M2"])

    expect(methodBodies(marked).get("M1")?.trim()).toBe("rv = 'a'.")
    expect(methodBodies(marked).get("M2")).toContain(RELIST_MARKER)
    expect(marked.replace(`${RELIST_MARKER}\r\n`, "")).toBe(source)
  })

  it.each(["'a  b'", "`a  b`", "|a  b|", "'it''s  here'", "|a\\|  b|"])(
    "preserves whitespace inside %s",
    literal => {
      expect(
        changedMethods(
          classSource(`rv = ${literal}.`, "RETURN."),
          classSource(`rv = ${literal.replace("  ", " ")}.`, "RETURN.")
        )
      ).toEqual(["M1"])
    }
  )

  it.each(["'text'", "`text`", "|text|", "|a { value } b|"])(
    "detects adding and removing literal %s",
    literal => {
      const before = classSource("rv = value.", "RETURN.")
      const after = classSource(`rv = ${literal}.`, "RETURN.")
      expect(changedMethods(before, after)).toEqual(["M1"])
      expect(changedMethods(after, before)).toEqual(["M1"])
    }
  )

  it("preserves trailing whitespace within multiline literal tokens", () => {
    const before = classSource("rv = |a  \nb|.", "RETURN.")
    const after = classSource("rv = |a \nb|.", "RETURN.")
    expect(changedMethods(before, after)).toEqual(["M1"])
    expect(changedMethods(after, before)).toEqual(["M1"])
  })

  it("does not interpret method delimiters inside multiline templates", () => {
    const source = classSource("rv = |first\nENDMETHOD.\nMETHOD fake.\nlast|.", "RETURN.")
    expect([...methodBodies(source).keys()]).toEqual(["M1", "M2"])
    expect(markMethods(source, ["M1"]).split(RELIST_MARKER)).toHaveLength(2)
  })

  it("handles method delimiters on one line and split across lines", () => {
    const source = "CLASS zcl_test IMPLEMENTATION. METHOD\n m1. rv = 'a'. ENDMETHOD. ENDCLASS."
    expect([...methodBodies(source).keys()]).toEqual(["M1"])
    expect(markMethods(source, ["M1"])).toContain(RELIST_MARKER)
  })

  it("finds nothing when there is no inactive version", () => {
    const source = classSource("rv = 'a'.", "RETURN.")

    expect(unlistedMethods(source, source, [], classUri)).toEqual([])
  })
})
