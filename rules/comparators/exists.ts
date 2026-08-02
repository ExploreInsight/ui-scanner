// ** import types
import type { ComparisonResult } from "../comparator-registry"

export function compareExists(actual: string | null): ComparisonResult {
  if (actual === null || actual === "") {
    return { passed: false, reason: "value missing or empty" }
  }
  return { passed: true }
}
