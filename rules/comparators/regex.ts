// ** import types
import type { ComparisonResult } from "../comparator-registry"

export function compareRegex(
  actual: string | null,
  expected: unknown,
): ComparisonResult {
  if (actual === null) {
    return { passed: false, reason: "value missing" }
  }
  if (typeof expected !== "string" && !(expected instanceof RegExp)) {
    return { passed: false, reason: "regex expected must be string or RegExp" }
  }
  try {
    const re = expected instanceof RegExp ? expected : new RegExp(expected)
    return { passed: re.test(actual) }
  } catch (e) {
    return {
      passed: false,
      reason: e instanceof Error ? `invalid regex: ${e.message}` : "invalid regex",
    }
  }
}
