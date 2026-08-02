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
    operator: partial.operator ?? "exact",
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

  test("exact operator passes on equal values", () => {
    const rule = makeRule({
      id: "exact-match",
      selector: "h1",
      property: "font-size",
      operator: "exact",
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
    expect(report.results[0]?.passed).toBe(true)
    expect(report.results[0]?.actual).toBe("16px")
  })

  test("regex operator passes on regex match", () => {
    const rule = makeRule({
      id: "regex-match",
      selector: "h1",
      property: "font-size",
      operator: "regex",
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

  test("regex operator fails on non-match", () => {
    const rule = makeRule({
      id: "regex-fail",
      selector: "h1",
      property: "font-size",
      operator: "regex",
      expected: /^2[0-9]px$/,
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "16px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.passed).toBe(false)
  })

  test("oneOf operator passes when actual in list", () => {
    const rule = makeRule({
      id: "oneof-match",
      selector: "nav",
      property: "display",
      operator: "oneOf",
      expected: ["flex", "block", "grid"],
    })
    const styles = [
      {
        selector: "nav",
        elements: [
          makeElement({
            tag: "nav",
            styles: { display: "flex" },
          }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.passed).toBe(true)
  })

  test("exists operator fails on null", () => {
    const rule = makeRule({
      id: "exists-fail",
      selector: "main",
      property: "padding",
      operator: "exists",
      expected: undefined,
    })
    const styles = [
      {
        selector: "main",
        elements: [makeElement({ tag: "main", styles: {} })],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.passed).toBe(false)
  })

  test("exists operator passes when value present", () => {
    const rule = makeRule({
      id: "exists-pass",
      selector: "main",
      property: "padding",
      operator: "exists",
      expected: undefined,
    })
    const styles = [
      {
        selector: "main",
        elements: [
          makeElement({ tag: "main", styles: { padding: "16px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.passed).toBe(true)
  })

  test("emits one finding per matching element", () => {
    const rule = makeRule({
      id: "multi",
      selector: "td",
      property: "padding",
      operator: "exact",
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

  test("attaches element identity to each finding", () => {
    const rule = makeRule({
      id: "identity",
      selector: "td",
      property: "padding",
      operator: "exact",
      expected: "8px",
    })
    const identity = makeIdentity({
      scanId: "ua-1-abc123",
      cssPath: "html > body > table > tr:nth-of-type(1) > td:nth-of-type(1)",
    })
    const styles = [
      {
        selector: "td",
        elements: [
          makeElement({ tag: "td", styles: { padding: "8px" }, identity }),
        ],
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

  test("unknown operator produces failed finding", () => {
    const rule = makeRule({
      id: "bad-op",
      operator: "exact",
      expected: "16px",
    })
    // mutate to unknown operator
    ;(rule as unknown as { operator: string }).operator = "made-up"
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "16px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, URL)
    expect(report.results[0]?.passed).toBe(false)
  })
})
