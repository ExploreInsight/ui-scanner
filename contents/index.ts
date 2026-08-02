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
import { SourceBridgeClient } from "./source-bridge-client"
import {
  applySourcesToFindings,
  collectFailedScanIds,
} from "../source-mapping"

chrome.runtime.onMessage.addListener(
  (message: ScanPageRequest, _sender, sendResponse) => {
    if (message.type !== "SCAN_PAGE") return

    let scannedElements: Element[] = []
    try {
      void runScanPage(message.rules, (els) => {
        scannedElements = els
      })
        .then((report) => sendResponse({ report }))
        .catch((e) => {
          sendResponse({
            report: {
              url: typeof window !== "undefined" ? window.location.href : "",
              timestamp: Date.now(),
              results: [],
            },
            error: e instanceof Error ? e.message : "scan failed",
          })
        })
        .finally(() => {
          clearScanIds(scannedElements)
        })
    } catch (e) {
      sendResponse({
        report: {
          url: typeof window !== "undefined" ? window.location.href : "",
          timestamp: Date.now(),
          results: [],
        },
        error: e instanceof Error ? e.message : "scan failed",
      })
      clearScanIds(scannedElements)
    }
    return true
  },
)

async function runScanPage(
  wireRules: WireRule[],
  collectScanned: (elements: Element[]) => void,
): Promise<ScanPageResponse["report"]> {
  const rules = wireRules.map(wireToRule)
  const selectors = [...new Set(rules.map((r) => r.selector))]
  const properties = [...new Set(rules.map((r) => r.property))]
  const { extracted, scannedElements } = extractStyles(selectors, properties)
  collectScanned(scannedElements)

  const report = evaluateRules(rules, extracted)

  const failedIds = collectFailedScanIds(report.results)
  if (failedIds.length > 0) {
    const client = new SourceBridgeClient()
    const { sources } = await client.requestSources(failedIds)
    applySourcesToFindings(report.results, sources)
  } else {
    applySourcesToFindings(report.results, new Map())
  }

  return report
}
