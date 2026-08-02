// ** import types
import type { DesignRule, DriftReport, DriftResult } from "./types"
import type { ExtractedStyles } from "../contents/types"

// ** import lib
import { compareValues } from "./compare"

export function evaluateRules(
  rules: DesignRule[],
  styles: ExtractedStyles[],
  url: string = typeof window !== "undefined" ? window.location.href : "",
): DriftReport {
  const styleMap = new Map<string, ExtractedStyles>()
  for (const s of styles) {
    styleMap.set(s.selector, s)
  }

  const results: DriftResult[] = []

  for (const rule of rules) {
    const extracted = styleMap.get(rule.selector)

    if (!extracted || extracted.elements.length === 0) {
      results.push({
        ruleId: rule.id,
        passed: false,
        selector: rule.selector,
        property: rule.property,
        expected: rule.expected instanceof RegExp ? rule.expected.source : rule.expected,
        actual: null,
        severity: rule.severity,
        category: rule.category,
        description: `${rule.description} — no matching elements found for selector`,
        element: null,
      })
      continue
    }

    for (const element of extracted.elements) {
      const actualValue = element.styles[rule.property] ?? null

      const passed = compareValues({
        expected: rule.expected,
        actual: actualValue,
        tolerance: rule.tolerance,
      })

      const scanId = element.identity?.scanId
      results.push({
        ruleId: scanId ? `${rule.id}[${scanId}]` : `${rule.id}[${element.index}]`,
        passed,
        selector: rule.selector,
        property: rule.property,
        expected: rule.expected instanceof RegExp ? rule.expected.source : rule.expected,
        actual: actualValue,
        severity: rule.severity,
        category: rule.category,
        description: rule.description,
        element: element.identity,
      })
    }
  }

  return {
    url,
    timestamp: Date.now(),
    results,
  }
}
