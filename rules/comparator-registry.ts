// ** import types
import type { RuleOperator } from "./types"

// ** import lib
import { compareExact } from "./comparators/exact"
import { compareRegex } from "./comparators/regex"
import { compareRange } from "./comparators/range"
import { compareOneOf } from "./comparators/one-of"
import { compareExists } from "./comparators/exists"

export interface ComparisonResult {
  passed: boolean
  reason?: string
}

export type Comparator = (
  actual: string | null,
  expected: unknown,
  tolerance?: number,
) => ComparisonResult

export const RULE_OPERATORS: readonly RuleOperator[] = [
  "exact",
  "regex",
  "range",
  "oneOf",
  "exists",
] as const

const registry: Record<RuleOperator, Comparator> = {
  exact: compareExact,
  regex: compareRegex,
  range: compareRange,
  oneOf: compareOneOf,
  exists: compareExists,
}

export function getComparator(operator: string): Comparator | null {
  if (operator in registry) {
    return registry[operator as RuleOperator]
  }
  return null
}

export function isRuleOperator(value: unknown): value is RuleOperator {
  return (
    typeof value === "string" && (RULE_OPERATORS as readonly string[]).includes(value)
  )
}
