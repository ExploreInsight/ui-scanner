// ** import types
import type { ComparisonResult } from "../comparator-registry"

export interface RangeExpected {
  min: number
  max: number
}

function isRangeExpected(value: unknown): value is RangeExpected {
  if (typeof value !== "object" || value === null) return false
  const obj = value as { min?: unknown; max?: unknown }
  return typeof obj.min === "number" && typeof obj.max === "number"
}

function parsePx(value: string): number | null {
  const match = value.match(/^(-?\d+(?:\.\d+)?)px$/)
  return match && match[1] !== undefined ? parseFloat(match[1]) : null
}

export function compareRange(
  actual: string | null,
  expected: unknown,
): ComparisonResult {
  if (actual === null) {
    return { passed: false, reason: "value missing" }
  }
  if (!isRangeExpected(expected)) {
    return {
      passed: false,
      reason: "range expected must be { min: number, max: number }",
    }
  }

  const px = parsePx(actual)
  if (px === null) {
    const numeric = Number(actual)
    if (Number.isNaN(numeric)) {
      return {
        passed: false,
        reason: `cannot parse '${actual}' as number`,
      }
    }
    return { passed: numeric >= expected.min && numeric <= expected.max }
  }

  return { passed: px >= expected.min && px <= expected.max }
}
