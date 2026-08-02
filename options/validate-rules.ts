// ** import types
import type { DesignRule, RuleCategory, RuleOperator } from "../rules/types"
export type { RuleCategory, RuleOperator }

// ** import lib
import { isRuleOperator } from "../rules/comparator-registry"
import { migrateRule } from "../rules/migrate-rule"

// ** import constants
export const RULE_CATEGORIES: RuleCategory[] = [
  "typography",
  "spacing",
  "border-radius",
  "colors",
  "component",
  "layout",
]

export const RULE_SEVERITIES: DesignRule["severity"][] = [
  "error",
  "warning",
  "info",
]

export const RULE_REQUIRED_FIELDS = [
  "id",
  "category",
  "property",
  "selector",
  "operator",
  "expected",
  "severity",
] as const

export interface ValidationError {
  ruleId?: string
  field?: string
  message: string
}

export interface ValidationResult {
  rules: DesignRule[]
  errors: ValidationError[]
}

export function isValidCategory(value: unknown): value is RuleCategory {
  return typeof value === "string" && RULE_CATEGORIES.includes(value as RuleCategory)
}

export function isValidSeverity(value: unknown): value is DesignRule["severity"] {
  return typeof value === "string" && RULE_SEVERITIES.includes(value as DesignRule["severity"])
}

export function isValidOperator(value: unknown): value is RuleOperator {
  return isRuleOperator(value)
}

export function isValidRuleShape(rule: unknown): rule is Partial<DesignRule> {
  return typeof rule === "object" && rule !== null
}

export function validateRules(rawRules: unknown[]): ValidationResult {
  const rules: DesignRule[] = []
  const errors: ValidationError[] = []
  const seenIds = new Set<string>()

  rawRules.forEach((raw, index) => {
    if (!isValidRuleShape(raw)) {
      errors.push({ message: `Rule at index ${index} is not an object` })
      return
    }

    const id = raw.id
    const ruleId = typeof id === "string" && id.length > 0 ? id : `unnamed-${index}`

    if (typeof id !== "string" || id.length === 0) {
      errors.push({ ruleId, field: "id", message: "id must be a non-empty string" })
    } else if (seenIds.has(id)) {
      errors.push({ ruleId, field: "id", message: `duplicate rule id: ${id}` })
    }

    if (!isValidCategory(raw.category)) {
      errors.push({
        ruleId,
        field: "category",
        message: `category must be one of: ${RULE_CATEGORIES.join(", ")}`,
      })
    }

    if (typeof raw.property !== "string" || raw.property.length === 0) {
      errors.push({ ruleId, field: "property", message: "property must be a non-empty string" })
    }

    if (typeof raw.selector !== "string" || raw.selector.length === 0) {
      errors.push({ ruleId, field: "selector", message: "selector must be a non-empty string" })
    }

    if (typeof raw.operator !== "undefined" && !isValidOperator(raw.operator)) {
      errors.push({
        ruleId,
        field: "operator",
        message: `operator must be one of: exact, regex, range, oneOf, exists`,
      })
    }

    if (!isValidSeverity(raw.severity)) {
      errors.push({
        ruleId,
        field: "severity",
        message: `severity must be one of: ${RULE_SEVERITIES.join(", ")}`,
      })
    }

    if (
      typeof raw.description !== "string" ||
      raw.description.length === 0
    ) {
      errors.push({
        ruleId,
        field: "description",
        message: "description must be a non-empty string",
      })
    }

    const result = migrateRule(raw)
    const hasValidId = typeof id === "string" && id.length > 0
    const isFirstOccurrence = hasValidId && !seenIds.has(id)
    if (result && hasValidId && isFirstOccurrence) {
      seenIds.add(id as string)
      rules.push(result.rule)
    }
  })

  return { rules, errors }
}

export function summarizeRules(rules: DesignRule[]): string {
  if (rules.length === 0) return "No rules"
  const parts: string[] = []
  for (const r of rules.slice(0, 5)) {
    const expected = formatExpected(r.expected)
    parts.push(
      `${r.id} [${r.operator}]: ${r.selector} { ${r.property}: ${expected} }`,
    )
  }
  const more = rules.length > 5 ? " (+" + (rules.length - 5) + " more)" : ""
  return parts.join("\n") + more
}

function formatExpected(expected: unknown): string {
  if (typeof expected === "string") return expected
  if (typeof expected === "number") return String(expected)
  if (expected instanceof RegExp) return expected.source
  if (Array.isArray(expected)) return `[${expected.join(", ")}]`
  if (expected === undefined || expected === null) return "(none)"
  if (typeof expected === "object") return JSON.stringify(expected)
  return String(expected)
}
