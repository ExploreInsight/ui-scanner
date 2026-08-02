// ** import types
import type { ComparisonResult } from "../comparator-registry"

export function compareExact(
  actual: string | null,
  expected: unknown,
): ComparisonResult {
  if (actual === null) {
    return { passed: false, reason: "value missing" }
  }
  const expectedString = String(expected)
  return { passed: actual === expectedString }
}
