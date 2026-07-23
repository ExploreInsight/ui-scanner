// ** import types
import type { ExtractedStyles, ElementStyles } from "./types"

export function extractStyles(
  selectors: string[],
  properties: string[],
): ExtractedStyles[] {
  const results: ExtractedStyles[] = []

  for (const selector of selectors) {
    let elements: NodeListOf<Element>

    try {
      elements = document.querySelectorAll(selector)
    } catch {
      results.push({ selector, elements: [] })
      continue
    }

    const elementStyles: ElementStyles[] = []

    elements.forEach((el, index) => {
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
      })
    })

    results.push({ selector, elements: elementStyles })
  }

  return results
}
