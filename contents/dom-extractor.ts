// ** import types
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
  invalidSelectors: Set<string>
  emptySelectors: Set<string>
  /**
   * Number of unique DOM elements that hit the style cache. Surfaced
   * so tests can assert that the same element read its computed
   * style once per scan, not once per matching selector.
   */
  uniqueStyleReads: number
}

/**
 * Per-scan style cache. Maps an Element to its CSSStyleDeclaration so
 * the same DOM node under multiple selectors triggers one
 * `getComputedStyle()` call, not N. Cache lives only for the duration
 * of one `extractStyles` call; a fresh scan gets a fresh cache.
 */
class StyleCache {
  private readonly map = new WeakMap<Element, CSSStyleDeclaration>()

  read(el: Element): CSSStyleDeclaration {
    const cached = this.map.get(el)
    if (cached) return cached
    const computed = window.getComputedStyle(el)
    this.map.set(el, computed)
    return computed
  }

  size(): number {
    // WeakMap has no .size; we count reads externally.
    return -1
  }
}

export function extractStyles(
  selectors: string[],
  properties: string[],
  context: ScanIdentityRegistry,
): ExtractionResult {
  const extracted: ExtractedStyles[] = []
  const scanned = new Set<Element>()
  const styleSeen = new Set<Element>()
  const scannedElements: Element[] = []
  const errors: ExtractionError[] = []
  const invalidSelectors = new Set<string>()
  const emptySelectors = new Set<string>()
  const styleCache = new StyleCache()
  let uniqueStyleReads = 0

  for (const selector of selectors) {
    let elements: NodeListOf<Element>

    try {
      elements = document.querySelectorAll(selector)
    } catch (e) {
      errors.push({
        code: "INVALID_SELECTOR",
        selector,
        message: e instanceof Error ? e.message : String(e),
      })
      invalidSelectors.add(selector)
      continue
    }

    if (elements.length === 0) {
      emptySelectors.add(selector)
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

      const computed = styleCache.read(el)
      if (!styleSeen.has(el)) {
        styleSeen.add(el)
        uniqueStyleReads += 1
      }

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

  return {
    extracted,
    scannedElements,
    errors,
    invalidSelectors,
    emptySelectors,
    uniqueStyleReads,
  }
}