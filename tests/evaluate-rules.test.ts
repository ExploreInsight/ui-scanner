import { describe, expect, test } from "bun:test"

// ** import types
import type { AuditReport, DesignRule, ElementIdentity, ElementStyles } from "../rules/types"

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

function opts(extra: Record<string, unknown> = {}): { url: string; viewport: AuditReport["viewport"]; ruleSource: "default" } {
  return {
    url: URL,
    viewport: { width: 0, height: 0, devicePixelRatio: 0 },
    ruleSource: "default",
    ...extra,
  }
}

describe("evaluateRules", () => {
  test("returns empty AuditReport when no rules", () => {
    const report = evaluateRules([], [], opts())
    expect(report.findings).toEqual([])
    expect(report.url).toBe(URL)
    expect(typeof report.timestamp).toBe("number")
    expect(report.schemaVersion).toBe(2)
    expect(report.summary.passed).toBe(0)
    expect(report.summary.failed).toBe(0)
  })

  test("emits one failed finding when no matching elements", () => {
    const rule = makeRule({
      id: "no-match",
      selector: ".missing",
      property: "color",
    })
    const report = evaluateRules([rule], [], opts())
    expect(report.findings).toHaveLength(1)
    expect(report.findings[0]?.passed).toBe(false)
    expect(report.findings[0]?.actual).toBeNull()
    expect(report.findings[0]?.description).toContain("no matching elements")
    expect(report.summary.failed).toBe(1)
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
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(true)
    expect(report.findings[0]?.actual).toBe("16px")
    expect(report.summary.passed).toBe(1)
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
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(true)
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
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(false)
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
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(true)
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
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(false)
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
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(true)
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
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings).toHaveLength(3)
    expect(report.findings[0]?.passed).toBe(true)
    expect(report.findings[1]?.passed).toBe(false)
    expect(report.findings[2]?.passed).toBe(true)
    expect(report.summary.passed).toBe(2)
    expect(report.summary.failed).toBe(1)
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
    const report = evaluateRules([rule], styles, opts())
    const finding = report.findings[0]
    expect(finding?.element).toEqual(identity)
    expect(finding?.element?.cssPath).toBe(
      "html > body > table > tr:nth-of-type(1) > td:nth-of-type(1)",
    )
  })

  test("no-matching-elements finding has null element", () => {
    const rule = makeRule({ id: "no-match", selector: ".missing" })
    const report = evaluateRules([rule], [], opts())
    expect(report.findings[0]?.element).toBeNull()
  })

  test("unknown operator produces failed finding", () => {
    const rule = makeRule({
      id: "bad-op",
      operator: "exact",
      expected: "16px",
    })
    ;(rule as unknown as { operator: string }).operator = "made-up"
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "16px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(false)
  })

  test("ruleId stays clean so findings of the same rule share it", () => {
    const rule = makeRule({
      id: "multi-id",
      selector: "td",
      property: "padding",
      operator: "exact",
      expected: "8px",
    })
    const styles = [
      {
        selector: "td",
        elements: [
          makeElement({
            tag: "td",
            styles: { padding: "8px" },
            index: 0,
            identity: makeIdentity({ scanId: "ua-1-aaa111" }),
          }),
          makeElement({
            tag: "td",
            styles: { padding: "0px" },
            index: 1,
            identity: makeIdentity({ scanId: "ua-2-bbb222" }),
          }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings).toHaveLength(2)
    expect(report.findings.every((r) => r.ruleId === "multi-id")).toBe(true)
  })

  test("findingId is unique per failing element", () => {
    const rule = makeRule({
      id: "multi-id",
      selector: "td",
      property: "padding",
      operator: "exact",
      expected: "8px",
    })
    const styles = [
      {
        selector: "td",
        elements: [
          makeElement({
            tag: "td",
            styles: { padding: "0px" },
            identity: makeIdentity({ scanId: "ua-1-aaa111" }),
          }),
          makeElement({
            tag: "td",
            styles: { padding: "4px" },
            identity: makeIdentity({ scanId: "ua-2-bbb222" }),
          }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings).toHaveLength(2)
    expect(report.findings[0]?.findingId).not.toBe(report.findings[1]?.findingId)
    expect(report.findings[0]?.findingId).toBe("multi-id:ua-1-aaa111")
    expect(report.findings[1]?.findingId).toBe("multi-id:ua-2-bbb222")
  })

  test("three elements failing same rule produce three distinct findingIds sharing ruleId", () => {
    const rule = makeRule({
      id: "btn-radius",
      selector: "button",
      property: "border-radius",
      operator: "exact",
      expected: "8px",
    })
    const styles = [
      {
        selector: "button",
        elements: Array.from({ length: 3 }, (_, i) =>
          makeElement({
            tag: "button",
            styles: { "border-radius": "0px" },
            identity: makeIdentity({ scanId: `ua-1-scan${i}` }),
          }),
        ),
      },
    ]
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings).toHaveLength(3)
    const findingIds = report.findings.map((r) => r.findingId)
    expect(new Set(findingIds).size).toBe(3)
    expect(report.findings.every((r) => r.ruleId === "btn-radius")).toBe(true)
    expect(report.summary.failed).toBe(3)
  })

  test("exact operator respects numeric tolerance", () => {
    const rule = makeRule({
      id: "tol-exact",
      selector: "h1",
      property: "font-size",
      operator: "exact",
      expected: "16px",
      tolerance: 2,
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "17px" } }),
          makeElement({ tag: "h1", styles: { "font-size": "20px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(true)
    expect(report.findings[1]?.passed).toBe(false)
  })

  test("range operator expands bounds by tolerance", () => {
    const rule = makeRule({
      id: "tol-range",
      selector: "h1",
      property: "font-size",
      operator: "range",
      expected: { min: 14, max: 16 },
      tolerance: 2,
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-size": "17px" } }),
          makeElement({ tag: "h1", styles: { "font-size": "20px" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(true)
    expect(report.findings[1]?.passed).toBe(false)
  })

  test("exact with tolerance falls back to string equality for non-numeric values", () => {
    const rule = makeRule({
      id: "tol-string",
      selector: "h1",
      property: "font-family",
      operator: "exact",
      expected: "Arial",
      tolerance: 2,
    })
    const styles = [
      {
        selector: "h1",
        elements: [
          makeElement({ tag: "h1", styles: { "font-family": "Helvetica" } }),
        ],
      },
    ]
    const report = evaluateRules([rule], styles, opts())
    expect(report.findings[0]?.passed).toBe(false)
  })
})
