// ** import types
import type { AuditFinding, ScanErrorCode } from "../rules/types"
import type { SourceContext } from "@ui-scanner/bridge-protocol"

// ** import lib
import { fallbackSourceContext } from "@ui-scanner/bridge-protocol"

export { fallbackSourceContext }

export interface ApplySourcesResult {
  resolved: number
  partial: number
  unavailable: number
  error: number
  bridgeError: ScanErrorCode | null
}

export function applySourcesToFindings(
  findings: AuditFinding[],
  sources: Map<string, SourceContext>,
  options: { failedOnly?: boolean; bridgeError?: ScanErrorCode | null } = {},
): ApplySourcesResult {
  const result: ApplySourcesResult = {
    resolved: 0,
    partial: 0,
    unavailable: 0,
    error: 0,
    bridgeError: options.bridgeError ?? null,
  }

  for (const finding of findings) {
    if (options.failedOnly && finding.passed) {
      // Passed findings keep their default fallback source. They
      // were not part of the bridge request — do not attach.
      finding.source = fallbackSourceContext()
      continue
    }
    const id = finding.element?.scanId
    if (!id) {
      finding.source = fallbackSourceContext()
      result.unavailable += 1
      continue
    }
    const source = sources.get(id) ?? fallbackSourceContext()
    finding.source = source
    bumpSourceStatus(result, source.status)
  }
  return result
}

function bumpSourceStatus(
  result: ApplySourcesResult,
  status: SourceContext["status"],
): void {
  if (status === "resolved") result.resolved += 1
  else if (status === "partial") result.partial += 1
  else if (status === "error") result.error += 1
  else result.unavailable += 1
}

export function collectFailedScanIds(findings: AuditFinding[]): string[] {
  const ids: string[] = []
  for (const finding of findings) {
    if (finding.passed) continue
    const id = finding.element?.scanId
    if (id) ids.push(id)
  }
  return ids
}
