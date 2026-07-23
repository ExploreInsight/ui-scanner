// ** import types
import type { ExtractedStyles } from "./types"

// ** import lib
import { extractStyles } from "./dom-extractor"

interface ScanMessage {
  type: "EXTRACT_STYLES"
  selectors: string[]
  properties: string[]
}

chrome.runtime.onMessage.addListener(
  (message: ScanMessage, _sender, sendResponse) => {
    if (message.type === "EXTRACT_STYLES") {
      const styles: ExtractedStyles[] = extractStyles(
        message.selectors,
        message.properties,
      )
      sendResponse({ styles })
    }
  },
)
