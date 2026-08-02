import { describe, expect, test } from "bun:test"

// ** import types
import type { DriftReport, DriftResult } from "../rules/types"

// ** import lib
import {
  countDuplicatesByRule,
  groupFailedFindings,
  summarizeSourceResolution,
} from "../report/group-findings"

function makeFinding(
  partial: Partial<DriftResult> & {
    ruleId: string
    passed: boolean
    source?: DriftResult["source"]
  },
): DriftResult {
  return {
    ruleId: partial.ruleId,
    passed: partial.passed,
    selector: partial.selector ?? "h1",
    property: partial.property ?? "font-size",
    expected: partial.expected ?? "16px",
    actual: partial.actual ?? null,
    severity: partial.severity ?? "error",
    category: partial.category ?? "typography",
    description: partial.description ?? "test",
    element: partial.element ?? null,
    source: partial.source ?? null,
  }
}

const RESOLVED_A: DriftResult["source"] = {
  status: "resolved",
  framework: "react",
  componentName: "ProductCard",
  filePath: "/src/components/ProductCard.tsx",
  lineNumber: 42,
}
const RESOLVED_B: DriftResult["source"] = {
  status: "resolved",
  framework: "react",
  componentName: "PrimaryButton",
  filePath: "/src/components/PrimaryButton.tsx",
  lineNumber: 18,
}

describe("groupFailedFindings", () => {
  test("groups by component name", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({
          ruleId: "r1",
          passed: false,
          source: RESOLVED_A,
        }),
        makeFinding({
          ruleId: "r2",
          passed: false,
          source: RESOLVED_A,
        }),
        makeFinding({
          ruleId: "r3",
          passed: false,
          source: RESOLVED_B,
        }),
      ],
    }
    const groups = groupFailedFindings(report, "component")
    expect(groups).toHaveLength(2)
    const productCard = groups.find((g) => g.key === "ProductCard")
    expect(productCard?.findings).toHaveLength(2)
    const button = groups.find((g) => g.key === "PrimaryButton")
    expect(button?.findings).toHaveLength(1)
  })

  test("groups by file path", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({ ruleId: "r1", passed: false, source: RESOLVED_A }),
        makeFinding({ ruleId: "r2", passed: false, source: RESOLVED_B }),
        makeFinding({
          ruleId: "r3",
          passed: false,
          source: { status: "unavailable" },
        }),
      ],
    }
    const groups = groupFailedFindings(report, "file")
    expect(groups).toHaveLength(3)
    const noFile = groups.find((g) => g.key === "(no file)")
    expect(noFile?.findings).toHaveLength(1)
  })

  test("groups by rule id", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({ ruleId: "r1", passed: false }),
        makeFinding({ ruleId: "r1", passed: false }),
        makeFinding({ ruleId: "r2", passed: false }),
      ],
    }
    const groups = groupFailedFindings(report, "rule")
    expect(groups).toHaveLength(2)
  })

  test("only includes failed findings", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({ ruleId: "r1", passed: false }),
        makeFinding({ ruleId: "r2", passed: true }),
      ],
    }
    const groups = groupFailedFindings(report, "rule")
    expect(groups).toHaveLength(1)
    expect(groups[0]?.findings).toHaveLength(1)
  })

  test("sorts resolved groups first", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({ ruleId: "r1", passed: false, source: { status: "unavailable" } }),
        makeFinding({ ruleId: "r2", passed: false, source: RESOLVED_A }),
      ],
    }
    const groups = groupFailedFindings(report, "component")
    expect(groups[0]?.status).toBe("resolved")
    expect(groups[1]?.status).toBe("unavailable")
  })
})

describe("countDuplicatesByRule", () => {
  test("counts rule occurrences", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({ ruleId: "r1", passed: false }),
        makeFinding({ ruleId: "r1", passed: false }),
        makeFinding({ ruleId: "r1", passed: false }),
        makeFinding({ ruleId: "r2", passed: false }),
      ],
    }
    const counts = countDuplicatesByRule(report)
    expect(counts[0]).toEqual({ ruleId: "r1", count: 3 })
    expect(counts[1]).toEqual({ ruleId: "r2", count: 1 })
  })

  test("skips passed findings", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({ ruleId: "r1", passed: false }),
        makeFinding({ ruleId: "r1", passed: true }),
      ],
    }
    const counts = countDuplicatesByRule(report)
    expect(counts).toEqual([{ ruleId: "r1", count: 1 }])
  })
})

describe("summarizeSourceResolution", () => {
  test("counts each status", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [
        makeFinding({ ruleId: "r1", passed: false, source: { status: "resolved" } }),
        makeFinding({ ruleId: "r2", passed: false, source: { status: "partial" } }),
        makeFinding({ ruleId: "r3", passed: false, source: { status: "unavailable" } }),
        makeFinding({ ruleId: "r4", passed: false, source: { status: "error" } }),
        makeFinding({ ruleId: "r5", passed: true }),
      ],
    }
    const summary = summarizeSourceResolution(report)
    expect(summary).toEqual({
      total: 4,
      resolved: 1,
      partial: 1,
      unavailable: 1,
      error: 1,
    })
  })

  test("treats missing source as unavailable", () => {
    const report: DriftReport = {
      url: "u",
      timestamp: 0,
      results: [makeFinding({ ruleId: "r1", passed: false })],
    }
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
