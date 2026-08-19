// ** import types
import type {
  ScanPageRequest,
  ScanPageResponse,
  WireRule,
} from "./types"
import type {
  AuditReport,
  ReportSummary,
  ReportViewport,
  RuleSourceKind,
  ScanErrorCode,
} from "../rules/types"

// ** import lib
import { runScan, toScanError } from "./scan-pipeline"
import { wireToRule } from "./types"

chrome.runtime.onMessage.addListener(
  (
    message: ScanPageRequest,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: ScanPageResponse) => void,
  ) => {
    if (message.type !== "SCAN_PAGE") return

    void (async () => {
      const ruleSource: RuleSourceKind = message.ruleSource ?? "default"
      try {
        const result = await runScan({
          selectors: [],
          properties: [],
          rules: message.rules,
          ruleSource,
        })
        if (result.error) {
          sendResponse({ report: result.report, error: result.error })
        } else {
          sendResponse({ report: result.report })
        }
      } catch (e) {
        const err = toScanError(e)
        sendResponse({
          report: emptyReport(ruleSource),
          error: err,
        })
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
  const viewport: ReportViewport =
    typeof window !== "undefined"
      ? {
          width: window.innerWidth,
          height: window.innerHeight,
          devicePixelRatio: window.devicePixelRatio,
        }
      : { width: 0, height: 0, devicePixelRatio: 0 }
  return {
    schemaVersion: 2,
    url: typeof window !== "undefined" ? window.location.href : "",
    timestamp: Date.now(),
    viewport,
    ruleSource,
    rulesEvaluated: 0,
    elementsEvaluated: 0,
    summary,
    errors: [],
    findings: [],
  }
}

export type { ScanPageResponse, WireRule, ScanPageRequest, ScanErrorCode }
