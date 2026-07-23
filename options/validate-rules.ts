// ** import types
import type { DesignRule, RuleCategory } from "../../rules/types"
export type { RuleCategory }

// ** import constants
export const RULE_CATEGORIES: RuleCategory[] = [
  "typography",
  "spacing",
  "border-radius",
  "colors",
  "component",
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

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export function isValidCategory(value: unknown): value is RuleCategory {
  return typeof value === "string" && RULE_CATEGORIES.includes(value as RuleCategory)
}

export function isValidSeverity(value: unknown): value is DesignRule["severity"] {
  return typeof value === "string" && RULE_SEVERITIES.includes(value as DesignRule["severity"])
}

export function coerceExpected(value: unknown): string | RegExp | null {
  if (typeof value === "number") return String(value)
  if (typeof value === "string") return value
  if (value instanceof RegExp) return value
  return null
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
    } else {
      seenIds.add(id)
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

    const expected = coerceExpected(raw.expected)
    if (expected === null) {
      errors.push({
        ruleId,
        field: "expected",
        message: "expected must be a string or number",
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

    const hasAllRequired =
      typeof id === "string" &&
      id.length > 0 &&
      isValidCategory(raw.category) &&
      typeof raw.property === "string" &&
      raw.property.length > 0 &&
      typeof raw.selector === "string" &&
      raw.selector.length > 0 &&
      expected !== null &&
      isValidSeverity(raw.severity) &&
      typeof raw.description === "string" &&
      raw.description.length > 0

    if (hasAllRequired && typeof id === "string") {
      const rule: DesignRule = {
        id,
        category: raw.category as RuleCategory,
        property: raw.property as string,
        selector: raw.selector as string,
        expected: expected as string,
        tolerance:
          typeof raw.tolerance === "number" ? raw.tolerance : undefined,
        severity: raw.severity as DesignRule["severity"],
        description: raw.description as string,
      }
      rules.push(rule)
    }
  })

  return { rules, errors }
}

export function summarizeRules(rules: DesignRule[]): string {
  if (rules.length === 0) return "No rules"
  const parts: string[] = []
  for (const r of rules.slice(0, 5)) {
    const expected =
      typeof r.expected === "string" ? r.expected : r.expected.source
    parts.push(`${r.id}: ${r.selector} { ${r.property}: ${expected} }`)
  }
  const more = rules.length > 5 ? ` (+${rules.length - 5} more)` : ""
  return parts.join("\n") + more
}
