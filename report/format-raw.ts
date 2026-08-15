// ** import types
import type { AuditReport } from "../rules/types"

export function formatRaw(report: AuditReport): string {
  return JSON.stringify(report, null, 2)
}
