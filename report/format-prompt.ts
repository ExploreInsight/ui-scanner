// ** import types
import type { AuditFinding, AuditReport } from "../rules/types"

// ** import lib
import { serializeExpectedForReport } from "../contents/types"
import { summarizeSourceResolution } from "./group-findings"

function formatLocation(
  componentName: string | null | undefined,
  filePath: string | null | undefined,
  lineNumber: number | null | undefined,
): string {
  const file = filePath ?? "(unknown file)"
  const line = lineNumber ? `:${lineNumber}` : ""
  const name = componentName ? `${componentName} ` : ""
  return `${name}@ ${file}${line}`
}

export function formatPrompt(
  report: AuditReport,
  context?: { projectName?: string },
): string {
  const lines: string[] = []

  lines.push(
    "Fix the UI violations listed below. Each violation includes the React component name and source file location when available. Update the relevant source files (not this report).",
  )
  lines.push("")

  if (context?.projectName) {
    lines.push(`Project: ${context.projectName}`)
    lines.push("")
  }

  lines.push(`URL: ${report.url}`)
  lines.push(`Date: ${new Date(report.timestamp).toISOString()}`)
  lines.push("")

  const failed = report.findings.filter((r) => !r.passed)
  if (failed.length === 0) {
    lines.push("No violations found. All rules passed.")
    lines.push("")
    return lines.join("\n")
  }

  const sourceSummary = summarizeSourceResolution(report)
  lines.push("Summary:")
  lines.push(`- ${failed.length} violations across ${report.rulesEvaluated} rule(s)`)
  lines.push(
    `- ${sourceSummary.resolved} React source locations resolved · ${sourceSummary.unavailable} unavailable · ${sourceSummary.error} error`,
  )
  lines.push("")

  const groupedByFile = groupByFile(failed)

  lines.push("Fix the following:")
  lines.push("")
  for (const group of groupedByFile) {
    lines.push(
      `### ${formatLocation(group.componentName, group.filePath, group.lineNumber)}`,
    )
    lines.push("")
    for (const v of group.findings) {
      lines.push(`- **${v.description}** (finding ${v.findingId})`)
      lines.push(`  - Property: \`${v.property}\``)
      lines.push(`  - Expected: \`${serializeExpectedForReport(v.expected)}\``)
      lines.push(`  - Actual: \`${v.actual ?? "null"}\``)
      lines.push(`  - Severity: ${v.severity}`)
      if (v.element?.cssPath) {
        lines.push(`  - Selector: \`${v.element.cssPath}\``)
      }
      lines.push(
        `  - Fix: Change \`${v.property}\` of \`${v.element?.cssPath ?? v.ruleId}\` to match "${v.actual ?? "<expected>"}" → "${typeof v.expected === "string" ? v.expected : JSON.stringify(v.expected)}"`,
      )
      lines.push("")
    }
  }

  lines.push("---")
  lines.push(
    "Apply each fix at the source file listed above. Do not change rules; change the component CSS or markup.",
  )
  lines.push("")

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
