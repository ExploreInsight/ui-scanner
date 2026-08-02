// ** import types
import type { DesignRule, RuleOperator, RuleCategory } from "./types"

// ** import lib
import { isRuleOperator } from "./comparator-registry"

export const RULE_SCHEMA_VERSION = 2 as const

export interface MigrationResult {
  rule: DesignRule
  migrated: boolean
  notes: string[]
}

const REGEX_HINT = /\\[dwsbnrtDSWBNRT]|^\^.*\$$|[\[\]\(\)\|]/

function looksLikeRegex(value: string): boolean {
  return REGEX_HINT.test(value)
}

function inferV1Operator(
  expected: string | RegExp | unknown,
): RuleOperator {
  if (expected instanceof RegExp) return "regex"
  if (typeof expected === "string" && looksLikeRegex(expected)) return "regex"
  return "exact"
}

function coerceExpectedAsString(value: unknown): string | null {
  if (typeof value === "string") return value
  if (typeof value === "number") return String(value)
  if (value instanceof RegExp) return value.source
  return null
}

const VALID_CATEGORIES: RuleCategory[] = [
  "typography",
  "spacing",
  "border-radius",
  "colors",
  "component",
  "layout",
]

function isCategory(v: unknown): v is RuleCategory {
  return typeof v === "string" && (VALID_CATEGORIES as string[]).includes(v)
}

const VALID_SEVERITIES = ["error", "warning", "info"] as const
type Severity = (typeof VALID_SEVERITIES)[number]
function isSeverity(v: unknown): v is Severity {
  return (
    typeof v === "string" && (VALID_SEVERITIES as readonly string[]).includes(v)
  )
}

export function migrateRule(input: unknown): MigrationResult | null {
  if (typeof input !== "object" || input === null) return null
  const raw = input as Record<string, unknown>

  const id = typeof raw.id === "string" ? raw.id : null
  const selector = typeof raw.selector === "string" ? raw.selector : null
  const property = typeof raw.property === "string" ? raw.property : null
  const description =
    typeof raw.description === "string" ? raw.description : null

  if (!id || !selector || !property || !description) return null
  if (!isCategory(raw.category)) return null
  if (!isSeverity(raw.severity)) return null

  const notes: string[] = []
  let operator: RuleOperator
  let expected: unknown

  if (isRuleOperator(raw.operator)) {
    operator = raw.operator
    expected = raw.expected
  } else {
    operator = inferV1Operator(raw.expected)
    const coerced = coerceExpectedAsString(raw.expected)
    if (coerced === null) return null
    expected = coerced
    notes.push(`inferred operator='${operator}' from V1 expected`)
  }

  const rule: DesignRule = {
    id,
    category: raw.category,
    property,
    selector,
    expected,
    severity: raw.severity,
    description,
    operator,
  }

  if (typeof raw.tolerance === "number") {
    rule.tolerance = raw.tolerance
  }

  const migrated = !isRuleOperator(raw.operator)
  return { rule, migrated, notes }
}

export function migrateRules(inputs: unknown[]): DesignRule[] {
  const rules: DesignRule[] = []
  for (const input of inputs) {
    const result = migrateRule(input)
    if (result) rules.push(result.rule)
  }
  return rules
}
