// ** import types
import type { AuditFinding, ScanErrorCode } from "../rules/types"
import type { ExtractedStyles, ElementStyles } from "./types"

// ** import lib
import {
  captureIdentity,
  ScanIdentityRegistry,
} from "./element-identity"

export interface ExtractionError {
  code: "INVALID_SELECTOR"
  selector: string
  message: string
}

export interface ExtractionResult {
  extracted: ExtractedStyles[]
  scannedElements: Element[]
  errors: ExtractionError[]
}

export function extractStyles(
  selectors: string[],
  properties: string[],
  context: ScanIdentityRegistry,
): ExtractionResult {
  const extracted: ExtractedStyles[] = []
  const scanned = new Set<Element>()
  const scannedElements: Element[] = []
  const errors: ExtractionError[] = []

  for (const selector of selectors) {
    let elements: NodeListOf<Element>

    try {
      elements = document.querySelectorAll(selector)
    } catch (e) {
      // Spec §Error Handling: one invalid selector must not cancel
      // other rules. Surface the error to the pipeline but keep
      // scanning everything else.
      errors.push({
        code: "INVALID_SELECTOR",
        selector,
        message: e instanceof Error ? e.message : String(e),
      })
      extracted.push({ selector, elements: [] })
      continue
    }

    const elementStyles: ElementStyles[] = []

    elements.forEach((el, index) => {
      const scanId = context.assign(el)
      if (!scanned.has(el)) {
        scanned.add(el)
        scannedElements.push(el)
      }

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

  return { extracted, scannedElements, errors }
}
