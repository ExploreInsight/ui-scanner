// ** import types
import type { DriftResult } from "../rules/types"
import type { SourceContext } from "@ui-scanner/bridge-protocol"

// ** import lib
import { fallbackSourceContext } from "@ui-scanner/bridge-protocol"

export { fallbackSourceContext }

export function applySourcesToFindings(
  findings: DriftResult[],
  sources: Map<string, SourceContext>,
): void {
  for (const finding of findings) {
    const id = finding.element?.scanId
    if (!id) {
      finding.source = fallbackSourceContext()
      continue
    }
    const source = sources.get(id)
    finding.source = source ?? fallbackSourceContext()
  }
}

export function collectFailedScanIds(findings: DriftResult[]): string[] {
  const ids: string[] = []
  for (const finding of findings) {
    if (!finding.passed) {
      const id = finding.element?.scanId
      if (id) ids.push(id)
    }
  }
  return ids
}
