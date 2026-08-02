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

chrome.runtime.onMessage.addListener(
  (message: ScanPageRequest, _sender, sendResponse) => {
    if (message.type !== "SCAN_PAGE") return

    try {
      const response = runScanPage(message.rules)
      sendResponse(response)
    } catch (e) {
      sendResponse({
        report: {
          url: typeof window !== "undefined" ? window.location.href : "",
          timestamp: Date.now(),
          results: [],
        },
        error: e instanceof Error ? e.message : "scan failed",
      })
    }
    return true
  },
)

function runScanPage(wireRules: WireRule[]): ScanPageResponse {
  const rules = wireRules.map(wireToRule)
  const selectors = [...new Set(rules.map((r) => r.selector))]
  const properties = [...new Set(rules.map((r) => r.property))]
  const styles = extractStyles(selectors, properties)
  const report = evaluateRules(rules, styles)
  return { report }
}
