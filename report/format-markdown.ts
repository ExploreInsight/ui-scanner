// ** import types
import type { AuditFinding, AuditReport, RuleCategory } from "../rules/types"

// ** import lib
import { serializeExpectedForReport } from "../contents/types"
import { summarizeSourceResolution } from "./group-findings"

function formatTimestamp(ts: number): string {
  return new Date(ts).toISOString()
}

function formatLocation(
  componentName: string | null | undefined,
  filePath: string | null | undefined,
  lineNumber: number | null | undefined,
): string | null {
  if (!filePath && !componentName) return null
  const file = filePath ?? "(unknown file)"
  const line = lineNumber ? `:${lineNumber}` : ""
  const name = componentName ? `${componentName} — ` : ""
  return `${name}${file}${line}`
}

export function formatMarkdown(report: AuditReport): string {
  const lines: string[] = []

  lines.push("# UI Audit Report")
  lines.push("")
  lines.push(`**URL**: ${report.url}`)
  lines.push(`**Scanned**: ${formatTimestamp(report.timestamp)}`)
  lines.push(`**Schema**: v${report.schemaVersion}`)
  lines.push("")

  const failed = report.findings.filter((r) => !r.passed)
  const passed = report.findings.filter((r) => r.passed)

  lines.push(
    `**${failed.length} violations** · ${passed.length} passed · ${report.findings.length} total`,
  )
  lines.push("")
  lines.push("**Summary**")
  lines.push(`- Rules evaluated: ${report.rulesEvaluated}`)
  lines.push(`- Elements evaluated: ${report.elementsEvaluated}`)
  lines.push(`- Errors: ${report.summary.errors} · Warnings: ${report.summary.warnings} · Info: ${report.summary.info}`)
  lines.push("")

  const sourceSummary = summarizeSourceResolution(report)
  if (sourceSummary.total > 0) {
    lines.push(
      `**Source mapping**: ${sourceSummary.resolved} resolved · ${sourceSummary.partial} partial · ${sourceSummary.unavailable} unavailable · ${sourceSummary.error} error`,
    )
    lines.push("")
  }

  if (failed.length === 0) {
    lines.push("All rules passed.")
    lines.push("")
    return lines.join("\n")
  }

  const groupedByFile = groupByFile(failed)
  const categories = [...new Set(failed.map((r) => r.category))] as RuleCategory[]

  lines.push("## Files affected")
  lines.push("")
  lines.push(`- ${groupedByFile.length}`)
  for (const [cat] of categoryCounts(failed)) {
    lines.push(`- ${cat}`)
  }
  lines.push("")

  lines.push("## Findings by source")
  lines.push("")

  for (const group of groupedByFile) {
    const heading = formatLocation(
      group.componentName,
      group.filePath,
      group.lineNumber,
    ) ?? "(no source)"
    lines.push(
      `### ${heading} — ${group.findings.length} violation${group.findings.length === 1 ? "" : "s"}`,
    )
    lines.push("")

    for (const v of group.findings) {
      lines.push(`- **${v.description}**`)
      lines.push(`  - Rule: \`${v.ruleId}\``)
      lines.push(`  - Finding: \`${v.findingId}\``)
      lines.push(`  - Property: \`${v.property}\``)
      lines.push(`  - Expected: \`${serializeExpectedForReport(v.expected)}\``)
      lines.push(`  - Actual: \`${v.actual ?? "null"}\``)
      lines.push(`  - Severity: ${v.severity}`)
      if (v.element?.cssPath) {
        lines.push(`  - Element: \`${v.element.cssPath}\``)
      }
      lines.push("")
    }
  }

  lines.push("## Findings by category")
  lines.push("")
  for (const category of categories) {
    const items = failed.filter((r) => r.category === category)
    lines.push(`### ${category} (${items.length})`)
    lines.push("")
    for (const v of items) {
      lines.push(`- \`${v.element?.cssPath ?? v.ruleId}\` — ${v.description}`)
    }
    lines.push("")
  }

  return lines.join("\n")
}

interface SourceGroup {
  filePath: string | null
  componentName: string | null
  lineNumber: number | null
  findings: AuditFinding[]
}

function groupByFile(findings: AuditFinding[]): SourceGroup[] {
  const map = new Map<string, SourceGroup>()
  for (const finding of findings) {
    const key = finding.source?.filePath ?? "(no source)"
    let group = map.get(key)
    if (!group) {
      group = {
        filePath: finding.source?.filePath ?? null,
        componentName: finding.source?.componentName ?? null,
        lineNumber: finding.source?.lineNumber ?? null,
        findings: [],
      }
      map.set(key, group)
    }
    group.findings.push(finding)
  }
  return Array.from(map.values())
}

function* categoryCounts(
  findings: AuditFinding[],
): Generator<[RuleCategory, number]> {
  const counts = new Map<RuleCategory, number>()
  for (const f of findings) {
    counts.set(f.category, (counts.get(f.category) ?? 0) + 1)
  }
  for (const [cat, count] of counts) yield [cat, count]
}
