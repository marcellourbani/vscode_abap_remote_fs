import type { InactiveObjectElement } from "abap-adt-api"
import { Statements } from "@abaplint/core"
import { parseAbapFile } from "../../../lib/functions"
import { normalizeAbapWhitespace } from "../../../lib/abapWhitespace"

/**
 * SAP can store a changed method include as inactive without listing it in the inactive objects
 * (DWINACTIV), for example after alternating SE24 and ADT edits (#641, #670). Activating the class
 * then succeeds but skips the method, so the old code keeps running while the class source shows
 * the new one. These helpers find such methods by comparing the active and inactive class source.
 */

const LISTED_METHOD = /[#;]name=([^;&#]+)/i

/** Tokenized boundaries avoid treating multiline templates or comments as ABAP statements. */
const methodRanges = (source: string) => {
  const parsed = parseAbapFile("zcl_source.clas.abap", source)
  if (!parsed) throw new Error("Cannot parse class source for activation checks")
  const offsets = [0]
  for (let index = 0; index < source.length; index++)
    if (source[index] === "\n") offsets.push(index + 1)
  const ranges: { name: string; start: number; end: number }[] = []
  let current: { name: string; start: number } | undefined
  for (const statement of parsed.getStatements()) {
    if (statement.get() instanceof Statements.MethodImplementation) {
      if (current) throw new Error("Nested method implementation in class source")
      const end = statement.getLastToken().getEnd()
      current = {
        name: statement.getTokens()[1].getStr().toUpperCase(),
        start: offsets[end.getRow() - 1] + end.getCol() - 1
      }
    } else if (statement.get() instanceof Statements.EndMethod) {
      if (!current) throw new Error("Method end without implementation")
      const start = statement.getFirstToken().getStart()
      ranges.push({ ...current, end: offsets[start.getRow() - 1] + start.getCol() - 1 })
      current = undefined
    }
  }
  if (current) throw new Error("Unterminated method implementation")
  return ranges
}

const normalizeMethod = (body: string) => {
  const normalized = body.replace(/\r\n/g, "\n")
  try {
    return normalizeAbapWhitespace("zmethod.prog.abap", normalized).trim()
  } catch {
    // Unsupported syntax must compare conservatively, never trigger a lossy normalization.
    return normalized
  }
}

/** Preserve all whitespace inside literals; false positives are safer than skipped changes. */
export const methodBodies = (source: string) =>
  new Map(
    methodRanges(source).map(({ name, start, end }) => [
      name,
      normalizeMethod(source.slice(start, end))
    ])
  )

/** Methods whose inactive implementation differs from the active one, new methods included */
export const changedMethods = (active: string, inactive: string) => {
  const activeBodies = methodBodies(active)
  return [...methodBodies(inactive)]
    .filter(([name, body]) => {
      const previous = activeBodies.get(name)
      return previous === undefined || previous !== body
    })
    .map(([name]) => name)
}

const decode = (text: string) => {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

const listedMethodName = (object: InactiveObjectElement, classUri: string) => {
  const uri = object["adtcore:uri"]
  if (!object["adtcore:type"].startsWith("CLAS/OM")) return
  if (!uri.toLowerCase().startsWith(`${classUri.toLowerCase()}/`)) return
  const name = LISTED_METHOD.exec(uri)?.[1]
  return name && decode(name).toUpperCase()
}

/** Methods of the class in the inactive objects list, upper case */
export const listedMethods = (inactiveObjects: InactiveObjectElement[], classUri: string) =>
  inactiveObjects.flatMap(object => listedMethodName(object, classUri) || [])

/** Changed methods of the class that are missing from the inactive objects list */
export const unlistedMethods = (
  active: string,
  inactive: string,
  inactiveObjects: InactiveObjectElement[],
  classUri: string
) => {
  const listed = new Set(listedMethods(inactiveObjects, classUri))
  return changedMethods(active, inactive).filter(name => !listed.has(name))
}

export const RELIST_MARKER = `" ABAP FS: temporary line, makes SAP list the method as inactive`

/**
 * Adds a comment line to the given methods: SAP only lists a method include it rewrites,
 * and it skips the ones whose source did not change
 */
export const markMethods = (source: string, methods: string[]) => {
  const names = new Set(methods.map(name => name.toUpperCase()))
  const ranges = methodRanges(source).filter(range => names.has(range.name))
  if (ranges.length !== names.size) throw new Error("Cannot locate every method to relist")
  const newline = source.includes("\r\n") ? "\r\n" : "\n"
  let result = source
  for (const { end } of ranges.reverse())
    result = `${result.slice(0, end)}${RELIST_MARKER}${newline}${result.slice(end)}`
  return result
}

const them = (methods: string[]) => (methods.length === 1 ? "it" : "them")

export const unlistedMethodsSummary = (className: string, methods: string[]) =>
  `SAP saved changes to ${methods.join(", ")} of ${className} without listing ${them(methods)} as inactive, so activating would keep the old code running. Activate from the main source of ${className} to let ABAP FS fix it.`

export const notRelistedSummary = (className: string, methods: string[]) =>
  `SAP saved changes to ${methods.join(", ")} of ${className} without listing ${them(methods)} as inactive, and saving again did not list ${them(methods)}, so the old code may still be running. Change and save ${methods.length === 1 ? "that method" : "those methods"}, then activate.`
