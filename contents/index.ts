// ** import types
import type {
  ScanPageRequest,
  ScanPageResponse,
  WireRule,
} from "./types"

// ** import lib
import { extractStyles } from "./dom-extractor"
import { evaluateRules } from "../rules/evaluate-rules"
import { wireToRule } from "./types"
import { ScanContext } from "./element-identity"
import { SourceBridgeClient } from "./source-bridge-client"
import {
  applySourcesToFindings,
  collectFailedScanIds,
} from "../source-mapping"
import {
  type ScanErrorCode,
  type AuditReport,
  type RuleSourceKind,
  type ReportSummary,
  type ReportViewport,
  type ScanError,
} from "../rules/types"
import { fallbackSourceContext as fallbackSourceContextProto } from "@ui-scanner/bridge-protocol"

chrome.runtime.onMessage.addListener(
  (message: ScanPageRequest, _sender, sendResponse) => {
    if (message.type !== "SCAN_PAGE") return

    void (async () => {
      const context = new ScanContext()
      try {
        const report = await runScanPage(message.rules, context, "default")
        sendResponse({ report })
      } catch (e) {
        const err = toScanError(e)
        const report: AuditReport = emptyReport(
          err.code === "SCAN_FAILED" ? "default" : "default",
        )
        sendResponse({ report, error: err })
      } finally {
        context.clearAll()
      }
    })()
    return true
  },
)

function emptyReport(ruleSource: RuleSourceKind): AuditReport {
  const summary: ReportSummary = {
    passed: 0,
    failed: 0,
    errors: 0,
    warnings: 0,
    info: 0,
    sourceResolved: 0,
    sourcePartial: 0,
    sourceUnavailable: 0,
    sourceError: 0,
  }
  const viewport: ReportViewport = currentViewport()
  return {
    schemaVersion: 2,
    url: typeof window !== "undefined" ? window.location.href : "",
    timestamp: Date.now(),
    viewport,
    ruleSource,
    rulesEvaluated: 0,
    elementsEvaluated: 0,
    summary,
    findings: [],
  }
}

function currentViewport(): ReportViewport {
  if (typeof window === "undefined") {
    return { width: 0, height: 0, devicePixelRatio: 0 }
  }
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
  }
}

function toScanError(e: unknown): ScanError {
  if (e instanceof Error) {
    const code = (e as Error & { scanErrorCode?: ScanErrorCode }).scanErrorCode
    return {
      code: code ?? "SCAN_FAILED",
      message: e.message,
      detail: e.stack,
    }
  }
  return { code: "SCAN_FAILED", message: String(e) }
}

async function runScanPage(
  wireRules: WireRule[],
  context: ScanContext,
  ruleSource: RuleSourceKind,
): Promise<AuditReport> {
  const rules = wireRules.map(wireToRule)
  const selectors = [...new Set(rules.map((r) => r.selector))]
  const properties = [...new Set(rules.map((r) => r.property))]

  let extraction
  try {
    extraction = extractStyles(selectors, properties, context)
  } catch (e) {
    const err = new Error(
      e instanceof Error ? `extraction failed: ${e.message}` : "extraction failed",
    )
    ;(err as Error & { scanErrorCode?: ScanErrorCode }).scanErrorCode =
      classifyExtractionError(e)
    throw err
  }

  const { extracted, scannedElements } = extraction
  context.register(scannedElements)

  const report = evaluateRules(rules, extracted, {
    url: window.location.href,
    viewport: currentViewport(),
    ruleSource,
  })

  const failedIds = collectFailedScanIds(report.findings)
  if (failedIds.length > 0) {
    const client = new SourceBridgeClient()
    let bridgeStatus: "ok" | "unavailable" | "timeout" = "ok"
    try {
      const result = await client.requestSources(failedIds)
      bridgeStatus = result.bridgeStatus
      const applyResult = applySourcesToFindings(report.findings, result.sources, {
        failedOnly: true,
      })
      report.summary.sourceResolved = applyResult.resolved
      report.summary.sourcePartial = applyResult.partial
      report.summary.sourceUnavailable = applyResult.unavailable
      report.summary.sourceError = applyResult.error
    } catch {
      bridgeStatus = "unavailable"
    }
    if (bridgeStatus !== "ok") {
      for (const finding of report.findings) {
        if (!finding.passed) finding.source = fallbackSourceContextProto()
      }
    }
  } else {
    applySourcesToFindings(report.findings, new Map(), { failedOnly: false })
  }

  return report
}

function classifyExtractionError(e: unknown): ScanErrorCode {
  if (e instanceof Error && /invalid selector/i.test(e.message)) {
    return "INVALID_SELECTOR"
  }
  return "SCAN_FAILED"
}

// `ScanPageResponse` references this file; keep error type complete.
export type { ScanPageResponse }
