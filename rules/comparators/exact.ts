// ** import types
import type { ComparisonResult } from "../comparator-registry"

export function compareExact(
  actual: string | null,
  expected: unknown,
  tolerance?: number,
): ComparisonResult {
  if (actual === null) {
    return { passed: false, reason: "value missing" }
  }
  if (tolerance !== undefined && tolerance >= 0) {
    // CSS shorthand values like "8px 16px" must not collapse to the
    // leading number via parseFloat — fall back to strict string equality.
    if (actual.includes(" ")) {
      return { passed: actual === String(expected) }
    }
    const actualNum = Number(parseFloat(actual))
    const expectedNum =
      typeof expected === "number"
        ? expected
        : Number(parseFloat(String(expected)))
    if (!Number.isNaN(actualNum) && !Number.isNaN(expectedNum)) {
      return { passed: Math.abs(actualNum - expectedNum) <= tolerance }
    }
  }
  const expectedString = String(expected)
  return { passed: actual === expectedString }
}
