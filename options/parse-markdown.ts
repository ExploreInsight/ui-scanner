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

export function parseMarkdownRules(text: string): ParseResult {
  const lines = text.split(/\r?\n/)
  const rules: Record<string, Record<string, unknown>> = {}
  let currentId: string | null = null

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, "")
    if (line.length === 0) continue

    const heading = /^###\s+(.+?)\s*$/.exec(line)
    if (heading) {
      currentId = heading[1].trim()
      if (!rules[currentId]) rules[currentId] = {}
      continue
    }

    if (currentId === null) continue

    const kv = /^([a-zA-Z][\w-]*)\s*:\s*(.*)$/.exec(line)
    if (!kv) continue

    const key = kv[1].toLowerCase()
    if (!FIELD_NAMES.has(key)) continue

    const value = kv[2].trim()
    rules[currentId][key] = coerceValue(value)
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
