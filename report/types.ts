import type { AuditReport } from "../rules/types"

export interface ReportContext {
  projectName?: string
  componentPath?: string
  notes?: string
}

export interface ReportFormatter {
  format(report: AuditReport): string
  name: string
}

export interface GroupedViolations {
  category: string
  violations: AuditReport["findings"]
}
