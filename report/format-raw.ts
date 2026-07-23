// ** import types
import type { DriftReport } from "../rules/types"

export function formatRaw(report: DriftReport): string {
  return JSON.stringify(report, null, 2)
}
