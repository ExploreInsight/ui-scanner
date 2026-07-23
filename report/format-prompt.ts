// ** import types
import type { DriftReport } from "../rules/types"
import type { RuleCategory } from "../rules/types"

export function formatPrompt(report: DriftReport, context?: { projectName?: string }): string {
  const lines: string[] = []

  lines.push("Fix the following UI violations found during an automated audit.")
  lines.push("")

  if (context?.projectName) {
    lines.push(`Project: ${context.projectName}`)
    lines.push("")
  }

  lines.push(`URL: ${report.url}`)
  lines.push(`Date: ${new Date(report.timestamp).toISOString()}`)
  lines.push("")

  const failed = report.results.filter((r) => !r.passed)

  if (failed.length === 0) {
    lines.push("No violations found. All rules passed.")
    lines.push("")
    return lines.join("\n")
  }

  const categories = [...new Set(failed.map((r) => r.category))] as RuleCategory[]

  for (const category of categories) {
    const violations = failed.filter((r) => r.category === category)
    lines.push(`### ${category} (${violations.length} issues)`)
    lines.push("")

    for (const v of violations) {
      lines.push(`- **${v.selector}** — ${v.description}`)
      lines.push(`  - Property: \`${v.property}\``)
      lines.push(`  - Expected: \`${v.expected}\``)
      lines.push(`  - Actual: \`${v.actual ?? "null"}\``)
      lines.push(`  - Severity: ${v.severity}`)
      lines.push(`  - Fix: Change \`${v.property}\` of \`${v.selector}\` to match "${v.expected}"`)
      lines.push("")
    }
  }

  lines.push("---")
  lines.push("Please apply the fixes listed above to resolve these UI audit violations.")
  lines.push("")

  return lines.join("\n")
}
