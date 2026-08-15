import { describe, expect, test } from "bun:test"

// ** import types
import type { DesignRule } from "../rules/types"

// ** import lib
import { migrateRule, migrateRules } from "../rules/migrate-rule"
import { parseRules } from "../options/parse-rules"
import { validateRules } from "../options/validate-rules"
import { evaluateRules } from "../rules/evaluate-rules"

const URL = "https://example.com/test"

describe("V1 rule file", () => {
  test("loads and migrates a V1 JSON rule set", () => {
    const v1Json = JSON.stringify({
      rules: [
        {
          id: "v1-h1-size",
          category: "typography",
          property: "font-size",
          selector: "h1",
          expected: "2[0-9]px",
          severity: "error",
          description: "H1 size 20-29px",
        },
        {
          id: "v1-button-radius",
          category: "border-radius",
          property: "border-radius",
          selector: "button",
          expected: "8px",
          severity: "info",
          description: "Button radius 8px",
        },
      ],
    })
    const parsed = parseRules(v1Json, "rules.json")
    expect(parsed.parseError).toBeUndefined()
    expect(parsed.rawRules).toHaveLength(2)
    const validation = validateRules(parsed.rawRules)
    expect(validation.errors).toEqual([])
    expect(validation.rules).toHaveLength(2)

    const rxRule = validation.rules.find((r) => r.id === "v1-h1-size")
    expect(rxRule?.operator).toBe("regex")
    expect(rxRule?.expected).toBe("2[0-9]px")

    const exactRule = validation.rules.find((r) => r.id === "v1-button-radius")
    expect(exactRule?.operator).toBe("exact")
    expect(exactRule?.expected).toBe("8px")
  })

  test("loads and migrates a V1 Markdown rule set", () => {
    const md = `# My Rules

### v1-md-size
selector: h1
property: font-size
category: typography
expected: ^[12][0-9]px$
severity: warning
description: H1 should be 10-29px
`
    const parsed = parseRules(md, "rules.md")
    expect(parsed.parseError).toBeUndefined()
    const validation = validateRules(parsed.rawRules)
    expect(validation.errors).toEqual([])
    expect(validation.rules).toHaveLength(1)
    expect(validation.rules[0]?.operator).toBe("regex")
  })

  test("V1 migration produces V2-shaped rules", () => {
    const raw = {
      id: "r",
      category: "typography",
      property: "font-size",
      selector: "h1",
      expected: "16px",
      severity: "error",
      description: "d",
    }
    const result = migrateRule(raw)
    expect(result?.rule.operator).toBe("exact")
    expect(result?.rule.expected).toBe("16px")
    expect(result?.migrated).toBe(true)
  })

  test("V2 rules pass through migration unchanged", () => {
    const raw = {
      id: "r",
      category: "layout",
      property: "display",
      selector: "nav",
      operator: "oneOf",
      expected: ["flex", "block", "grid"],
      severity: "warning",
      description: "d",
    }
    const result = migrateRule(raw)
    expect(result?.migrated).toBe(false)
    expect(result?.rule.operator).toBe("oneOf")
    expect(result?.rule.expected).toEqual(["flex", "block", "grid"])
  })

  test("migrateRules returns only valid rules", () => {
    const rules = migrateRules([
      {
        id: "good",
        category: "typography",
        property: "font-size",
        selector: "h1",
        expected: "16px",
        severity: "error",
        description: "d",
      },
      null,
      { random: "object" },
    ])
    expect(rules).toHaveLength(1)
  })
})

describe("Invalid selectors", () => {
  test("evaluateRules handles missing selectors gracefully", () => {
    const rules: DesignRule[] = [
      {
        id: "broken",
        category: "typography",
        property: "font-size",
        selector: ">>>invalid<<<",
        operator: "exact",
        expected: "16px",
        severity: "error",
        description: "broken selector",
      },
    ]
    const styles = [
      { selector: ">>>invalid<<<", elements: [] },
    ]
    const report = evaluateRules(rules, styles, { url: URL })
    expect(report.findings).toHaveLength(1)
    expect(report.findings[0]?.passed).toBe(false)
    expect(report.findings[0]?.description).toContain("no matching elements")
    expect(report.summary.failed).toBe(1)
  })
})

describe("Many matching elements", () => {
  test("emits one finding per element", () => {
    const rule: DesignRule = {
      id: "many",
      category: "spacing",
      property: "padding",
      selector: "td",
      operator: "exact",
      expected: "8px",
      severity: "error",
      description: "padding",
    }
    const elements = Array.from({ length: 50 }, (_, i) => ({
      tag: "td",
      className: "",
      styles: { padding: i % 2 === 0 ? "8px" : "0px" },
      index: i,
      identity: {
        scanId: `scan-${i}`,
        tagName: "td",
        cssPath: `html > body > table > tr > td:nth-of-type(${i + 1})`,
        id: null,
        classNames: [],
        textPreview: null,
        bounds: { x: 0, y: 0, width: 0, height: 0 },
      },
    }))
    const report = evaluateRules([rule], [{ selector: "td", elements }], { url: URL })
    expect(report.findings).toHaveLength(50)
    expect(report.findings.filter((r) => r.passed)).toHaveLength(25)
    expect(report.findings.filter((r) => !r.passed)).toHaveLength(25)
    expect(report.summary.passed).toBe(25)
    expect(report.summary.failed).toBe(25)
    // All 25 failures share the same ruleId but distinct findingIds.
    const failedIds = report.findings
      .filter((r) => !r.passed)
      .map((r) => r.findingId)
    expect(new Set(failedIds).size).toBe(25)
    expect(
      report.findings.filter((r) => !r.passed).every((r) => r.ruleId === "many"),
    ).toBe(true)
  })
})
