// ** import types
import type { ComparisonResult } from "../comparator-registry"

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string")
}

export function compareOneOf(
  actual: string | null,
  expected: unknown,
): ComparisonResult {
  if (actual === null) {
    return { passed: false, reason: "value missing" }
  }
  if (!isStringArray(expected)) {
    return { passed: false, reason: "oneOf expected must be string[]" }
  }
  return { passed: expected.includes(actual) }
}
