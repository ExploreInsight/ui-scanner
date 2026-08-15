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
