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

export interface ApplyOptions {
  /** Only stamp sources on findings where !finding.passed. */
  failedOnly?: boolean
  /**
   * If a finding already has a real mapping (resolved/partial/error),
   * keep it. Only fill the slot when it is missing or still fallback.
   * This is required for partial-result preservation: a later batch
   * timeout must not destroy earlier batches' resolved mappings.
   */
  preserveExisting?: boolean
  bridgeError?: ScanErrorCode | null
}

export function applySourcesToFindings(
  findings: AuditFinding[],
  sources: Map<string, SourceContext>,
  options: ApplyOptions = {},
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
      finding.source = fallbackSourceContext()
      continue
    }

    if (options.preserveExisting && hasRealSource(finding.source)) {
      // Keep the existing mapping; do not overwrite.
      bumpSourceStatus(result, finding.source.status)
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

function hasRealSource(source: SourceContext): boolean {
  return (
    source.status === "resolved" ||
    source.status === "partial" ||
    source.status === "error"
  )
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