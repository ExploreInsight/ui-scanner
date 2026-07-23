// ** import types
import type { DriftReport } from "../rules/types"
import type { RuleCategory } from "../rules/types"

function formatTimestamp(ts: number): string {
  return new Date(ts).toISOString()
}

export function formatMarkdown(report: DriftReport): string {
  const lines: string[] = []

  lines.push("# UI Audit Report")
  lines.push("")
  lines.push(`**URL**: ${report.url}`)
  lines.push(`**Scanned**: ${formatTimestamp(report.timestamp)}`)
  lines.push("")

  const failed = report.results.filter((r) => !r.passed)
  const passed = report.results.filter((r) => r.passed)

  lines.push(`**${failed.length} violations** · ${passed.length} passed`)
  lines.push("")

  if (failed.length === 0) {
    lines.push("All rules passed.")
    lines.push("")
    return lines.join("\n")
  }

  const categories = [...new Set(failed.map((r) => r.category))] as RuleCategory[]

  for (const category of categories) {
    const violations = failed.filter((r) => r.category === category)
    lines.push(`## ${category} (${violations.length})`)
    lines.push("")

    for (const v of violations) {
      lines.push(`### ${v.selector}`)
      lines.push(`- **Property**: ${v.property}`)
      lines.push(`- **Expected**: ${v.expected}`)
      lines.push(`- **Actual**: ${v.actual ?? "null"}`)
      lines.push(`- **Severity**: ${v.severity}`)
      lines.push(`- **Description**: ${v.description}`)
      lines.push("")
    }
  }

  return lines.join("\n")
}
