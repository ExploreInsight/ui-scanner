// ** import types
import type { DesignRule, DriftReport, DriftResult } from "./types"
import type { ExtractedStyles } from "../contents/types"

// ** import lib
import { getComparator } from "./comparator-registry"
import { readProperty } from "./normalize"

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
        expected: serializeExpected(rule.expected),
        actual: null,
        severity: rule.severity,
        category: rule.category,
        description: `${rule.description} — no matching elements found for selector`,
        element: null,
        source: null,
      })
      continue
    }

    for (const element of extracted.elements) {
      const result = evaluateOne(rule, element)
      results.push(result)
    }
  }

  return {
    url,
    timestamp: Date.now(),
    results,
  }
}

function evaluateOne(
  rule: DesignRule,
  element: import("./types").ElementStyles,
): DriftResult {
  const actualValue = readProperty(element, rule.property)
  const comparator = getComparator(rule.operator)
  const scanId = element.identity?.scanId

  const baseResult = {
    ruleId: scanId ? `${rule.id}[${scanId}]` : `${rule.id}[${element.index}]`,
    selector: rule.selector,
    property: rule.property,
    expected: serializeExpected(rule.expected),
    actual: element.styles[rule.property] ?? null,
    severity: rule.severity,
    category: rule.category,
    description: rule.description,
    element: element.identity,
    source: null,
  }

  if (!comparator) {
    return {
      ...baseResult,
      passed: false,
      actual: actualValue,
    }
  }

  const comparison = comparator(actualValue, rule.expected)
  return {
    ...baseResult,
    passed: comparison.passed,
    actual: actualValue,
  }
}

function serializeExpected(expected: unknown): string {
  if (typeof expected === "string") return expected
  if (typeof expected === "number") return String(expected)
  if (expected instanceof RegExp) return expected.source
  if (Array.isArray(expected)) return expected.join(", ")
  if (typeof expected === "object" && expected !== null) {
    return JSON.stringify(expected)
  }
  return String(expected)
}
