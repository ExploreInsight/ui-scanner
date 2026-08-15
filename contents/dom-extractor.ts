// ** import types
import type { ExtractedStyles, ElementStyles } from "./types"

// ** import lib
import {
  attachScanId,
  captureIdentity,
  makeScanId,
  ScanContext,
} from "./element-identity"

export interface ExtractionResult {
  extracted: ExtractedStyles[]
  scannedElements: Element[]
}

export function extractStyles(
  selectors: string[],
  properties: string[],
  _context?: ScanContext,
): ExtractionResult {
  const extracted: ExtractedStyles[] = []
  const scannedElements: Element[] = []

  for (const selector of selectors) {
    let elements: NodeListOf<Element>

    try {
      elements = document.querySelectorAll(selector)
    } catch {
      extracted.push({ selector, elements: [] })
      continue
    }

    const elementStyles: ElementStyles[] = []

    elements.forEach((el, index) => {
      const scanId = makeScanId()
      attachScanId(el, scanId)
      scannedElements.push(el)

      const computed = window.getComputedStyle(el)
      const styles: Record<string, string> = {}

      for (const prop of properties) {
        styles[prop] = computed.getPropertyValue(prop)
      }

      elementStyles.push({
        tag: el.tagName.toLowerCase(),
        className: el.className?.toString() || "",
        styles,
        index,
        identity: captureIdentity(el, scanId),
      })
    })

    extracted.push({ selector, elements: elementStyles })
  }

  return { extracted, scannedElements }
}
