// ** import types
import type { AuditFinding, AuditReport } from "../rules/types"

export type GroupBy = "component" | "file" | "rule"

export interface SourceGroup {
  key: string
  componentName: string | null
  filePath: string | null
  lineNumber: number | null
  status:
    | "resolved"
    | "partial"
    | "unavailable"
    | "error"
    | "no-source"
  findings: AuditFinding[]
}

function statusRank(status: SourceGroup["status"]): number {
  switch (status) {
    case "resolved":
      return 0
    case "partial":
      return 1
    case "error":
      return 2
    case "unavailable":
      return 3
    case "no-source":
      return 4
  }
}

function pickGroupKey(
  finding: AuditFinding,
  groupBy: GroupBy,
): { key: string; componentName: string | null; filePath: string | null; lineNumber: number | null; status: SourceGroup["status"] } {
  const source = finding.source
  if (groupBy === "component") {
    const name = source?.componentName ?? "(no component)"
    return {
      key: name,
      componentName: source?.componentName ?? null,
      filePath: source?.filePath ?? null,
      lineNumber: source?.lineNumber ?? null,
      status: source?.status ?? "no-source",
    }
  }
  if (groupBy === "file") {
    const path = source?.filePath ?? "(no file)"
    return {
      key: path,
      componentName: source?.componentName ?? null,
      filePath: source?.filePath ?? null,
      lineNumber: source?.lineNumber ?? null,
      status: source?.status ?? "no-source",
    }
  }
  return {
    key: finding.ruleId,
    componentName: source?.componentName ?? null,
    filePath: source?.filePath ?? null,
    lineNumber: source?.lineNumber ?? null,
    status: source?.status ?? "no-source",
  }
}

export function groupFailedFindings(
  report: AuditReport,
  groupBy: GroupBy,
): SourceGroup[] {
  const failed = report.findings.filter((r) => !r.passed)
  const map = new Map<string, SourceGroup>()

  for (const finding of failed) {
    const meta = pickGroupKey(finding, groupBy)
    let group = map.get(meta.key)
    if (!group) {
      group = {
        key: meta.key,
        componentName: meta.componentName,
        filePath: meta.filePath,
        lineNumber: meta.lineNumber,
        status: meta.status,
        findings: [],
      }
      map.set(meta.key, group)
    }
    group.findings.push(finding)
  }

  return Array.from(map.values()).sort((a, b) => {
    const rank = statusRank(a.status) - statusRank(b.status)
    if (rank !== 0) return rank
    return a.key.localeCompare(b.key)
  })
}

export interface DuplicateCount {
  ruleId: string
  count: number
}

export function countDuplicatesByRule(report: AuditReport): DuplicateCount[] {
  const failed = report.findings.filter((r) => !r.passed)
  const map = new Map<string, number>()
  for (const finding of failed) {
    map.set(finding.ruleId, (map.get(finding.ruleId) ?? 0) + 1)
  }
  return Array.from(map.entries())
    .map(([ruleId, count]) => ({ ruleId, count }))
    .sort((a, b) => b.count - a.count)
}

export interface SourceResolutionSummary {
  total: number
  resolved: number
  partial: number
  unavailable: number
  error: number
}

export function summarizeSourceResolution(
  report: AuditReport,
): SourceResolutionSummary {
  const summary: SourceResolutionSummary = {
    total: 0,
    resolved: 0,
    partial: 0,
    unavailable: 0,
    error: 0,
  }
  for (const finding of report.findings) {
    if (finding.passed) continue
    // Source summary counts only reflect the React bridge outcome.
    // No-match findings (passed=false with element===null) never had
    // a chance to map to React — they aren't "unavailable" React
    // sources, they are "selector matched nothing". They contribute
    // to summary.total but not to sourceUnavailable.
    if (finding.element === null) {
      summary.total += 1
      continue
    }
    summary.total += 1
    const status = finding.source?.status ?? "unavailable"
    if (status === "resolved") summary.resolved += 1
    else if (status === "partial") summary.partial += 1
    else if (status === "error") summary.error += 1
    else summary.unavailable += 1
  }
  return summary
}
