// ** import utils
import { parseJsonRules, type ParseResult as JsonResult } from "./parse-json"
import { parseMarkdownRules, type ParseResult as MarkdownResult } from "./parse-markdown"
import { parsePropertiesRules, type ParseResult as PropertiesResult } from "./parse-properties"

// ** import constants
export type RuleFormat = "json" | "markdown" | "properties" | "unknown"

export interface DetectResult {
  format: RuleFormat
  rawRules: unknown[]
  parseError?: string
}

export function detectFormat(filename: string, mime?: string): RuleFormat {
  const lower = filename.toLowerCase()
  if (lower.endsWith(".json")) return "json"
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "markdown"
  if (lower.endsWith(".properties") || lower.endsWith(".ini") || lower.endsWith(".cfg")) {
    return "properties"
  }

  if (mime) {
    if (mime === "application/json") return "json"
    if (mime === "text/markdown") return "markdown"
  }

  return "unknown"
}

export function parseRules(
  text: string,
  filename: string,
  mime?: string,
): DetectResult {
  const format = detectFormat(filename, mime)

  switch (format) {
    case "json":
      return attach(format, parseJsonRules(text))
    case "markdown":
      return attach(format, parseMarkdownRules(text))
    case "properties":
      return attach(format, parsePropertiesRules(text))
    default:
      return {
        format: "unknown",
        rawRules: [],
        parseError:
          "Unrecognized file format. Use .json, .md, or .properties",
      }
  }
}

function attach(
  format: RuleFormat,
  result: JsonResult | MarkdownResult | PropertiesResult,
): DetectResult {
  return {
    format,
    rawRules: result.rawRules,
    ...(result.parseError !== undefined ? { parseError: result.parseError } : {}),
  }
}
