import type { DriftReport } from "../rules/types"

export interface ReportContext {
  projectName?: string
  componentPath?: string
  notes?: string
}

export interface ReportFormatter {
  format(report: DriftReport): string
  name: string
}

export interface GroupedViolations {
  category: string
  violations: DriftReport["results"]
}
