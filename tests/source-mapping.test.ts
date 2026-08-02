import { describe, expect, test } from "bun:test"

// ** import types
import type { DriftResult } from "../rules/types"

// ** import lib
import {
  applySourcesToFindings,
  collectFailedScanIds,
} from "../source-mapping"

function makeFinding(
  partial: Partial<DriftResult> & { scanId?: string; passed: boolean },
): DriftResult {
  return {
    ruleId: partial.ruleId ?? "rule-1",
    passed: partial.passed,
    selector: partial.selector ?? "h1",
    property: partial.property ?? "font-size",
    expected: partial.expected ?? "16px",
    actual: partial.actual ?? null,
    severity: partial.severity ?? "error",
    category: partial.category ?? "typography",
    description: partial.description ?? "test",
    element: partial.scanId
      ? {
          scanId: partial.scanId,
          tagName: "h1",
          cssPath: null,
          id: null,
          classNames: [],
          textPreview: null,
          bounds: { x: 0, y: 0, width: 0, height: 0 },
        }
      : null,
    source: null,
  }
}

describe("collectFailedScanIds", () => {
  test("returns scanIds from failed findings", () => {
    const findings = [
      makeFinding({ scanId: "ua-1", passed: false }),
      makeFinding({ scanId: "ua-2", passed: false }),
      makeFinding({ scanId: "ua-3", passed: true }),
    ]
    expect(collectFailedScanIds(findings)).toEqual(["ua-1", "ua-2"])
  })

  test("skips findings with no element identity", () => {
    const findings = [
      makeFinding({ scanId: "ua-1", passed: false }),
      makeFinding({ passed: false }),
    ]
    expect(collectFailedScanIds(findings)).toEqual(["ua-1"])
  })

  test("returns empty array when no failures", () => {
    const findings = [makeFinding({ scanId: "ua-1", passed: true })]
    expect(collectFailedScanIds(findings)).toEqual([])
  })
})

describe("applySourcesToFindings", () => {
  test("attaches source from map by scanId", () => {
    const findings = [makeFinding({ scanId: "ua-1", passed: false })]
    const sources = new Map([
      [
        "ua-1",
        {
          status: "resolved" as const,
          componentName: "Header",
          filePath: "/Header.tsx",
        },
      ],
    ])
    applySourcesToFindings(findings, sources)
    expect(findings[0]?.source).toEqual({
      status: "resolved",
      componentName: "Header",
      filePath: "/Header.tsx",
    })
  })

  test("uses fallback for missing scanId", () => {
    const findings = [makeFinding({ passed: false })]
    applySourcesToFindings(findings, new Map())
    expect(findings[0]?.source).toEqual({ status: "unavailable" })
  })

  test("uses fallback when scanId not in map", () => {
    const findings = [makeFinding({ scanId: "ua-missing", passed: false })]
    applySourcesToFindings(findings, new Map())
    expect(findings[0]?.source).toEqual({ status: "unavailable" })
  })

  test("does not modify finding when source is null but element exists", () => {
    const finding = makeFinding({ scanId: "ua-1", passed: false })
    const findings = [finding]
    applySourcesToFindings(findings, new Map())
    expect(findings[0]?.source).toEqual({ status: "unavailable" })
  })
})
