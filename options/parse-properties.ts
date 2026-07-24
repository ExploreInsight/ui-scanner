// ** import types
import type { DesignRule } from "../../rules/types"

export interface ParseResult {
  rawRules: unknown[]
  parseError?: string
}

const FIELD_NAMES = new Set([
  "id",
  "category",
  "property",
  "selector",
  "expected",
  "tolerance",
  "severity",
  "description",
])

const VALID_FIELDS = new Set([
  "rule",
  "id",
  "category",
  "property",
  "selector",
  "expected",
  "tolerance",
  "severity",
  "description",
])

export function parsePropertiesRules(text: string): ParseResult {
  const lines = text.split(/\r?\n/)
  const rules: Record<string, Record<string, unknown>> = {}

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, "")
    if (line.length === 0 || line.startsWith("#") || line.startsWith("!")) continue

    const eq = line.indexOf("=")
    if (eq === -1) continue

    const rawKey = line.slice(0, eq).trim()
    const rawValue = line.slice(eq + 1).trim()

    const dotted = rawKey.split(".")
    if (dotted.length < 2 || dotted[0] !== "rule") continue

    const id = dotted[1]
    const field = dotted[2]
    if (!id || !field) continue
    if (!FIELD_NAMES.has(field)) continue

    if (!rules[id]) rules[id] = {}
    rules[id][field] = coerceValue(rawValue)
  }

  const rawRules: unknown[] = []
  for (const [id, fields] of Object.entries(rules)) {
    rawRules.push({ id, ...fields })
  }

  return { rawRules }
}

function coerceValue(value: string): unknown {
  if (value === "true") return true
  if (value === "false") return false
  if (value !== "" && !Number.isNaN(Number(value)) && /^-?\d+(\.\d+)?$/.test(value)) {
    return Number(value)
  }
  return value
}
