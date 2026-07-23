// ** import types
import type { DesignRule } from "../../rules/types"

export interface ParseResult {
  rawRules: unknown[]
  parseError?: string
}

export function parseJsonRules(text: string): ParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (e) {
    return {
      rawRules: [],
      parseError: e instanceof Error ? e.message : "Invalid JSON",
    }
  }

  if (typeof parsed !== "object" || parsed === null) {
    return { rawRules: [], parseError: "Expected an object with a `rules` array" }
  }

  const obj = parsed as Record<string, unknown>
  const rules = obj.rules

  if (!Array.isArray(rules)) {
    return {
      rawRules: [],
      parseError: "Expected `{ rules: [...] }` at the top level",
    }
  }

  return { rawRules: rules as unknown[] }
}
