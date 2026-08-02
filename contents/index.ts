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
import { clearScanIds } from "./element-identity"

chrome.runtime.onMessage.addListener(
  (message: ScanPageRequest, _sender, sendResponse) => {
    if (message.type !== "SCAN_PAGE") return

    let scannedElements: Element[] = []
    try {
      const response = runScanPage(message.rules, (els) => {
        scannedElements = els
      })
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
    } finally {
      clearScanIds(scannedElements)
    }
    return true
  },
)

function runScanPage(
  wireRules: WireRule[],
  collectScanned: (elements: Element[]) => void,
): ScanPageResponse {
  const rules = wireRules.map(wireToRule)
  const selectors = [...new Set(rules.map((r) => r.selector))]
  const properties = [...new Set(rules.map((r) => r.property))]
  const { extracted, scannedElements } = extractStyles(selectors, properties)
  collectScanned(scannedElements)
  const report = evaluateRules(rules, extracted)
  return { report }
}
