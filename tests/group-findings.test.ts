import { describe, expect, test } from "bun:test"

// ** import types
import type { AuditFinding, AuditReport, DesignRule, ElementStyles } from "../rules/types"

// ** import lib
import {
  countDuplicatesByRule,
  groupFailedFindings,
  summarizeSourceResolution,
} from "../report/group-findings"
import { evaluateRules } from "../rules/evaluate-rules"

function makeElement(index: number, padding: string): ElementStyles {
  return {
    tag: "td",
    className: "",
    styles: { padding },
    index,
    identity: {
      scanId: `ua-${index}-scan`,
      tagName: "td",
      cssPath: `html > body > table > td:nth-of-type(${index + 1})`,
      id: null,
      classNames: [],
      textPreview: null,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    },
  }
}

function makeRule(partial: Partial<DesignRule>): DesignRule {
  return {
    id: partial.id ?? "test-rule",
    category: partial.category ?? "typography",
    property: partial.property ?? "padding",
    selector: partial.selector ?? "td",
    operator: partial.operator ?? "exact",
    expected: partial.expected ?? "8px",
    severity: partial.severity ?? "error",
    description: partial.description ?? "test rule",
    ...(partial.tolerance !== undefined ? { tolerance: partial.tolerance } : {}),
  }
}

function makeFinding(
  partial: Partial<AuditFinding> & {
    ruleId: string
    passed: boolean
    source?: AuditFinding["source"]
    findingId?: string
  },
): AuditFinding {
  return {
    findingId: partial.findingId ?? `${partial.ruleId}:test`,
    ruleId: partial.ruleId,
    passed: partial.passed,
    property: partial.property ?? "font-size",
    expected: partial.expected ?? "16px",
    actual: partial.actual ?? null,
    severity: partial.severity ?? "error",
    category: partial.category ?? "typography",
    description: partial.description ?? "test",
    element: partial.element ?? null,
    source: partial.source ?? { status: "unavailable" },
  }
}

const RESOLVED_A: AuditFinding["source"] = {
  status: "resolved",
  framework: "react",
  componentName: "ProductCard",
  filePath: "/src/components/ProductCard.tsx",
  lineNumber: 42,
}
const RESOLVED_B: AuditFinding["source"] = {
  status: "resolved",
  framework: "react",
  componentName: "PrimaryButton",
  filePath: "/src/components/PrimaryButton.tsx",
  lineNumber: 18,
}

function emptyReport(): AuditReport {
  return {
    schemaVersion: 2,
    url: "u",
    timestamp: 0,
    viewport: { width: 0, height: 0, devicePixelRatio: 0 },
    ruleSource: "default",
    rulesEvaluated: 0,
    elementsEvaluated: 0,
    summary: {
      passed: 0,
      failed: 0,
      errors: 0,
      warnings: 0,
      info: 0,
      sourceResolved: 0,
      sourcePartial: 0,
      sourceUnavailable: 0,
      sourceError: 0,
    },
    errors: [],
    findings: [],
  }
}

describe("groupFailedFindings", () => {
  test("groups by component name", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false, source: RESOLVED_A }),
      makeFinding({ ruleId: "r2", passed: false, source: RESOLVED_A }),
      makeFinding({ ruleId: "r3", passed: false, source: RESOLVED_B }),
    ]
    const groups = groupFailedFindings(report, "component")
    expect(groups).toHaveLength(2)
    const productCard = groups.find((g) => g.key === "ProductCard")
    expect(productCard?.findings).toHaveLength(2)
    const button = groups.find((g) => g.key === "PrimaryButton")
    expect(button?.findings).toHaveLength(1)
  })

  test("groups by file path", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false, source: RESOLVED_A }),
      makeFinding({ ruleId: "r2", passed: false, source: RESOLVED_B }),
      makeFinding({
        ruleId: "r3",
        passed: false,
        source: { status: "unavailable" },
      }),
    ]
    const groups = groupFailedFindings(report, "file")
    expect(groups).toHaveLength(3)
    const noFile = groups.find((g) => g.key === "(no file)")
    expect(noFile?.findings).toHaveLength(1)
  })

  test("groups by rule id", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false }),
      makeFinding({ ruleId: "r1", passed: false }),
      makeFinding({ ruleId: "r2", passed: false }),
    ]
    const groups = groupFailedFindings(report, "rule")
    expect(groups).toHaveLength(2)
  })

  test("only includes failed findings", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false }),
      makeFinding({ ruleId: "r2", passed: true }),
    ]
    const groups = groupFailedFindings(report, "rule")
    expect(groups).toHaveLength(1)
    expect(groups[0]?.findings).toHaveLength(1)
  })

  test("sorts resolved groups first", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({
        ruleId: "r1",
        passed: false,
        source: { status: "unavailable" },
      }),
      makeFinding({ ruleId: "r2", passed: false, source: RESOLVED_A }),
    ]
    const groups = groupFailedFindings(report, "component")
    expect(groups[0]?.status).toBe("resolved")
    expect(groups[1]?.status).toBe("unavailable")
  })

  test("groups three findings with same ruleId but distinct findingIds into one rule group", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({
        ruleId: "btn-radius",
        passed: false,
        findingId: "btn-radius:ua-1-a",
        source: RESOLVED_A,
      }),
      makeFinding({
        ruleId: "btn-radius",
        passed: false,
        findingId: "btn-radius:ua-2-b",
        source: RESOLVED_A,
      }),
      makeFinding({
        ruleId: "btn-radius",
        passed: false,
        findingId: "btn-radius:ua-3-c",
        source: RESOLVED_A,
      }),
    ]
    const groups = groupFailedFindings(report, "rule")
    expect(groups).toHaveLength(1)
    expect(groups[0]?.key).toBe("btn-radius")
    expect(groups[0]?.findings).toHaveLength(3)
    expect(new Set(groups[0]?.findings.map((f) => f.findingId)).size).toBe(3)
  })
})

describe("countDuplicatesByRule", () => {
  test("counts rule occurrences", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false }),
      makeFinding({ ruleId: "r1", passed: false }),
      makeFinding({ ruleId: "r1", passed: false }),
      makeFinding({ ruleId: "r2", passed: false }),
    ]
    const counts = countDuplicatesByRule(report)
    expect(counts[0]).toEqual({ ruleId: "r1", count: 3 })
    expect(counts[1]).toEqual({ ruleId: "r2", count: 1 })
  })

  test("skips passed findings", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false }),
      makeFinding({ ruleId: "r1", passed: true }),
    ]
    const counts = countDuplicatesByRule(report)
    expect(counts).toEqual([{ ruleId: "r1", count: 1 }])
  })

  test("counts duplicates from real evaluator output", () => {
    const rule = makeRule({ id: "cell-padding", expected: "8px" })
    const report = evaluateRules(
      [rule],
      [
        {
          selector: "td",
          elements: [
            makeElement(0, "8px"),
            makeElement(1, "0px"),
            makeElement(2, "4px"),
          ],
        },
      ],
      { url: "u" },
    )
    const counts = countDuplicatesByRule(report)
    expect(counts).toEqual([{ ruleId: "cell-padding", count: 2 }])
  })
})

describe("countDuplicatesByRule + evaluator", () => {
  test("rule grouping from real evaluator output groups per rule, not per element", () => {
    const rule = makeRule({ id: "cell-padding", expected: "8px" })
    const report = evaluateRules(
      [rule],
      [
        {
          selector: "td",
          elements: [
            makeElement(0, "8px"),
            makeElement(1, "0px"),
            makeElement(2, "4px"),
          ],
        },
      ],
      { url: "u" },
    )
    const groups = groupFailedFindings(report, "rule")
    expect(groups).toHaveLength(1)
    expect(groups[0]?.key).toBe("cell-padding")
    expect(groups[0]?.findings).toHaveLength(2)
  })
})

describe("summarizeSourceResolution", () => {
  test("counts each status for findings with element identity", () => {
    const report = emptyReport()
    const identity = {
      scanId: "ua-1",
      tagName: "h1",
      cssPath: null,
      id: null,
      classNames: [],
      textPreview: null,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    }
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false, element: identity, source: { status: "resolved" } }),
      makeFinding({ ruleId: "r2", passed: false, element: identity, source: { status: "partial" } }),
      makeFinding({ ruleId: "r3", passed: false, element: identity, source: { status: "unavailable" } }),
      makeFinding({ ruleId: "r4", passed: false, element: identity, source: { status: "error" } }),
      makeFinding({ ruleId: "r5", passed: true, element: identity }),
    ]
    const summary = summarizeSourceResolution(report)
    expect(summary).toEqual({
      total: 4,
      resolved: 1,
      partial: 1,
      unavailable: 1,
      error: 1,
    })
  })

  test("no-match findings (element===null) do not inflate sourceUnavailable", () => {
    // Three no-match findings + one real-failed finding with no
    // source bridge result. The previous contract lumped no-match
    // findings into sourceUnavailable, inflating that counter and
    // contradicting the per-card source mapping. They should now
    // count toward total only.
    const report = emptyReport()
    const identity = {
      scanId: "ua-1",
      tagName: "h1",
      cssPath: null,
      id: null,
      classNames: [],
      textPreview: null,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    }
    report.findings = [
      makeFinding({ ruleId: "no-match-1", passed: false, source: { status: "unavailable" } }),
      makeFinding({ ruleId: "no-match-2", passed: false, source: { status: "unavailable" } }),
      makeFinding({ ruleId: "no-match-3", passed: false, source: { status: "unavailable" } }),
      makeFinding({ ruleId: "real-failed", passed: false, element: identity, source: { status: "unavailable" } }),
    ]
    const summary = summarizeSourceResolution(report)
    expect(summary).toEqual({
      total: 4,
      resolved: 0,
      partial: 0,
      unavailable: 1,
      error: 0,
    })
  })

  test("missing source on finding with element counts as unavailable", () => {
    const report = emptyReport()
    const identity = {
      scanId: "ua-1",
      tagName: "h1",
      cssPath: null,
      id: null,
      classNames: [],
      textPreview: null,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    }
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false, element: identity }),
    ]
    const summary = summarizeSourceResolution(report)
    expect(summary).toEqual({
      total: 1,
      resolved: 0,
      partial: 0,
      unavailable: 1,
      error: 0,
    })
  })
})
