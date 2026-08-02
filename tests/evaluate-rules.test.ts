import { describe, expect, test } from "bun:test"

// ** import types
import type { DesignRule, ElementIdentity, ElementStyles } from "../rules/types"

// ** import lib
import { evaluateRules } from "../rules/evaluate-rules"

const URL = "https://example.com/test"

function makeIdentity(overrides: Partial<ElementIdentity> = {}): ElementIdentity {
  return {
    scanId: overrides.scanId ?? `scan-${Math.random().toString(36).slice(2, 8)}`,
    tagName: overrides.tagName ?? "h1",
    cssPath: overrides.cssPath ?? "html > body > h1",
    id: overrides.id ?? null,
    classNames: overrides.classNames ?? [],
    textPreview: overrides.textPreview ?? null,
    bounds: overrides.bounds ?? { x: 0, y: 0, width: 0, height: 0 },
  }
}

function makeElement(
  partial: Partial<ElementStyles> & { styles: Record<string, string> },
): ElementStyles {
  return {
    tag: partial.tag ?? "h1",
    className: partial.className ?? "",
    styles: partial.styles,
    index: partial.index ?? 0,
    identity: partial.identity ?? null,
  }
}

function makeRule(partial: Partial<DesignRule>): DesignRule {
  return {
    id: partial.id ?? "test-rule",
    category: partial.category ?? "typography",
    property: partial.property ?? "font-size",
    selector: partial.selector ?? "h1",
    expected: partial.expected ?? "16px",
    severity: partial.severity ?? "error",
    description: partial.description ?? "test rule",
    ...(partial.tolerance !== undefined ? { tolerance: partial.tolerance } : {}),
  }
}

describe("evaluateRules", () => {
  test("returns empty report when no rules", () => {
    const report = evaluateRules([], [], URL)
    expect(report.results).toEqual([])
    expect(report.url).toBe(URL)
    expect(typeof report.timestamp).toBe("number")
  })

  test("emits one failed finding when no matching elements", () => {
    const rule = makeRule({
      id: "no-match",
      selector: ".missing",
      property: "color",
    })
    const report = evaluateRules([rule], [], URL)
    expect(report.results).toHaveLength(1)
    expect(report.results[0]?.passed).toBe(false)
    expect(report.results[0]?.actual).toBeNull()
    expect(report.results[0]?.description).toContain("no matching elements")
  })

  test("emits one passed finding when value matches exact", () => {
    const rule = makeRule({
      id: "exact-match",
      selector: "h1",
      property: "font-size",
      expected: "16px",
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({
            tag: "h1",
            styles: { "font-size": "16px" },
            identity: makeIdentity({ cssPath: "html > body > h1" }),
          }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results).toHaveLength(1)
    expect(report.results[0]?.passed).toBe(true)
    expect(report.results[0]?.actual).toBe("16px")
  })

  test("emits one failed finding when value does not match", () => {
    const rule = makeRule({
      id: "exact-fail",
      selector: "h1",
      property: "font-size",
      expected: "16px",
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({
            tag: "h1",
            styles: { "font-size": "12px" },
            identity: makeIdentity({ cssPath: "html > body > h1" }),
          }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results).toHaveLength(1)
    expect(report.results[0]?.passed).toBe(false)
    expect(report.results[0]?.actual).toBe("12px")
  })

  test("emits one finding per matching element", () => {
    const rule = makeRule({
      id: "multi",
      selector: "td",
      property: "padding",
      expected: "8px",
    })
    const styles = [
      {
        selector: "td",
        elements: [
          makeElement({ tag: "td", styles: { padding: "8px" }, index: 0 }),
          makeElement({ tag: "td", styles: { padding: "0px" }, index: 1 }),
          makeElement({ tag: "td", styles: { padding: "8px" }, index: 2 }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results).toHaveLength(3)
    expect(report.results[0]?.passed).toBe(true)
    expect(report.results[1]?.passed).toBe(false)
    expect(report.results[2]?.passed).toBe(true)
  })

  test("treats RegExp expected as RegExp", () => {
    const rule = makeRule({
      id: "regex-match",
      selector: "h1",
      property: "font-size",
      expected: /^1[46]px$/,
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "14px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.passed).toBe(true)
  })

  test("accepts value within tolerance", () => {
    const rule = makeRule({
      id: "tol-match",
      selector: "h1",
      property: "font-size",
      expected: "16px",
      tolerance: 2,
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "17px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.passed).toBe(true)
  })

  test("serializes expected as RegExp source in result", () => {
    const rule = makeRule({
      id: "regex-source",
      selector: "h1",
      property: "font-size",
      expected: /^1[46]px$/,
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "14px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.expected).toBe("^1[46]px$")
  })

  test("attaches element identity to each finding", () => {
    const rule = makeRule({
      id: "identity",
      selector: "td",
      property: "padding",
      expected: "8px",
    })
    const identity = makeIdentity({
      scanId: "ua-1-abc123",
      cssPath: "html > body > table > tr:nth-of-type(1) > td:nth-of-type(1)",
    })
    const styles = [
      {
        selector: "td",
        elements: [makeElement({ tag: "td", styles: { padding: "8px" }, identity })],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    const result = report.results[0]
    expect(result?.element).toEqual(identity)
    expect(result?.selector).toBe("td")
  })

  test("no-matching-elements finding has null element", () => {
    const rule = makeRule({ id: "no-match", selector: ".missing" })
    const report = evaluateRules([rule], [], URL)
    expect(report.results[0]?.element).toBeNull()
  })
})
