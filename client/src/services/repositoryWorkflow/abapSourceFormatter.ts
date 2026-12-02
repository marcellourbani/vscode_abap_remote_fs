import { Config, PrettyPrinter } from "@abaplint/core"
import { parseAbapFile } from "../../lib/functions"
import { normalizeAbapWhitespace } from "../../lib/abapWhitespace"

export const REPOSITORY_ABAP_FORMAT_VERSION = "abaplint-upper-token-space-class-method-order-v8"

let config: Config | undefined

function repositoryFormatConfig(): Config {
  if (config) return config
  config = new Config(
    JSON.stringify({
      rules: {
        sequential_blank: {
          lines: 4
        },
        keyword_case: {
          style: "upper",
          ignoreExceptions: true,
          ignoreLowerClassImplmentationStatement: true,
          ignoreGlobalClassDefinition: false,
          ignoreGlobalInterface: false,
          ignoreFunctionModuleName: false
        }
      }
    })
  )
  return config
}

export function formatRepositoryAbap(fileName: string, source: string): string {
  const normalizedName = abapFileName(fileName)
  const parsed =
    parseAbapFile(normalizedName, source) ??
    parseAbapFile(`${normalizedName.replace(/\.abap$/i, "")}.prog.abap`, source)
  const formatted = parsed && new PrettyPrinter(parsed, repositoryFormatConfig()).run()
  if (source && !formatted) throw new Error(`ABAPLint formatting failed for ${fileName}`)
  return normalizeAbapWhitespace(normalizedName, formatted || "")
}

function abapFileName(fileName: string): string {
  return fileName.toLowerCase().endsWith(".abap") ? fileName : `${fileName}.prog.abap`
}
