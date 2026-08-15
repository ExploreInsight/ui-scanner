import { describe, expect, test } from "bun:test"

// ** import types
import type { AuditFinding, AuditReport } from "../rules/types"

// ** import lib
import { formatMarkdown } from "../report/format-markdown"
import { formatPrompt } from "../report/format-prompt"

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

function makeFinding(
  partial: Partial<AuditFinding> & { ruleId: string; passed: boolean },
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

describe("formatMarkdown with source", () => {
  test("includes source location in heading", () => {
    const report = emptyReport()
    report.url = "https://example.com"
    report.timestamp = 1700000000000
    report.findings = [
      makeFinding({
        ruleId: "card-padding",
        passed: false,
        description: "Card padding wrong",
        property: "padding",
        expected: "16px",
        actual: "12px",
        source: {
          status: "resolved",
          framework: "react",
          componentName: "ProductCard",
          filePath: "/src/components/ProductCard.tsx",
          lineNumber: 42,
        },
      }),
    ]
    const md = formatMarkdown(report)
    expect(md).toContain("ProductCard")
    expect(md).toContain("/src/components/ProductCard.tsx")
    expect(md).toContain(":42")
    expect(md).toContain("1 violation")
  })

  test("reports source mapping summary", () => {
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
      makeFinding({
        ruleId: "r1",
        passed: false,
        element: identity,
        source: { status: "resolved" },
      }),
      makeFinding({
        ruleId: "r2",
        passed: false,
        element: identity,
        source: { status: "unavailable" },
      }),
    ]
    const md = formatMarkdown(report)
    expect(md).toContain("1 resolved")
    expect(md).toContain("1 unavailable")
  })

  test("handles no-source findings with (no source) heading", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({
        ruleId: "no-src",
        passed: false,
        source: { status: "unavailable" },
      }),
    ]
    const md = formatMarkdown(report)
    expect(md).toContain("(no source)")
  })

  test("groups multiple violations from same source", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({
        ruleId: "r1",
        passed: false,
        source: {
          status: "resolved",
          componentName: "ProductCard",
          filePath: "/a.tsx",
          lineNumber: 1,
        },
      }),
      makeFinding({
        ruleId: "r2",
        passed: false,
        source: {
          status: "resolved",
          componentName: "ProductCard",
          filePath: "/a.tsx",
          lineNumber: 1,
        },
      }),
    ]
    const md = formatMarkdown(report)
    expect(md).toContain("2 violations")
  })
})

describe("formatPrompt with source", () => {
  test("includes component name and file path with line", () => {
    const report = emptyReport()
    report.url = "u"
    report.timestamp = 1700000000000
    report.findings = [
      makeFinding({
        ruleId: "btn-height",
        passed: false,
        description: "Button height wrong",
        property: "height",
        expected: "40px",
        actual: "36px",
        source: {
          status: "resolved",
          framework: "react",
          componentName: "PrimaryButton",
          filePath: "/src/components/PrimaryButton.tsx",
          lineNumber: 18,
        },
      }),
    ]
    const prompt = formatPrompt(report, { projectName: "TestApp" })
    expect(prompt).toContain("Project: TestApp")
    expect(prompt).toContain("PrimaryButton")
    expect(prompt).toContain("/src/components/PrimaryButton.tsx")
    expect(prompt).toContain(":18")
    expect(prompt).toContain("Fix:")
  })

  test("uses (unknown file) when no source", () => {
    const report = emptyReport()
    report.findings = [
      makeFinding({ ruleId: "r1", passed: false, source: { status: "unavailable" } }),
    ]
    const prompt = formatPrompt(report)
    expect(prompt).toContain("(unknown file)")
  })
})
