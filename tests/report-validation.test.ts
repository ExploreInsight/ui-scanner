import { describe, expect, test } from "bun:test"

// ** import lib
import { coerceReport, isValidReport, validateReport } from "../popup/report-validation"

describe("validateReport / isValidReport", () => {
  test("accepts a well-formed AuditReport", () => {
    const valid = {
      schemaVersion: 2,
      url: "https://example.com",
      timestamp: 1700000000000,
      viewport: { width: 1440, height: 900, devicePixelRatio: 1 },
      ruleSource: "default",
      rulesEvaluated: 1,
      elementsEvaluated: 5,
      summary: {
        passed: 4,
        failed: 1,
        errors: 1,
        warnings: 0,
        info: 0,
        sourceResolved: 0,
        sourcePartial: 0,
        sourceUnavailable: 1,
        sourceError: 0,
      },
      errors: [],
      findings: [],
    }
    expect(isValidReport(valid)).toBe(true)
    expect(validateReport(valid).ok).toBe(true)
  })

  test("flags missing summary", () => {
    const r = {
      url: "u",
      timestamp: 0,
      viewport: { width: 0, height: 0, devicePixelRatio: 0 },
      ruleSource: "default",
      rulesEvaluated: 0,
      elementsEvaluated: 0,
      errors: [],
      findings: [],
    }
    const v = validateReport(r)
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.fields).toContain("summary")
  })

  test("flags missing findings", () => {
    const r = {
      summary: { passed: 0 },
      url: "u",
      errors: [],
    }
    const v = validateReport(r)
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.fields).toContain("findings")
  })

  test("flags missing errors", () => {
    const r = {
      summary: { passed: 0 },
      url: "u",
      findings: [],
    }
    const v = validateReport(r)
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.fields).toContain("errors")
  })

  test("flags missing url", () => {
    const r = {
      summary: { passed: 0 },
      findings: [],
      errors: [],
    }
    const v = validateReport(r)
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.fields).toContain("url")
  })

  test("rejects non-object", () => {
    expect(isValidReport(null)).toBe(false)
    expect(isValidReport(undefined)).toBe(false)
    expect(isValidReport("string")).toBe(false)
    expect(isValidReport(42)).toBe(false)
    expect(isValidReport([])).toBe(false)
  })
})

describe("coerceReport", () => {
  test("returns null when findings is not an array (cannot recover)", () => {
    expect(coerceReport({ summary: {}, url: "u", errors: [] })).toBeNull()
    expect(coerceReport(null)).toBeNull()
  })

  test("fills missing summary with safe defaults", () => {
    const r = {
      url: "https://x.com",
      findings: [],
      errors: [],
    }
    const c = coerceReport(r)
    expect(c).not.toBeNull()
    expect(c!.summary.passed).toBe(0)
    expect(c!.summary.failed).toBe(0)
    expect(c!.summary.errors).toBe(0)
    expect(c!.schemaVersion).toBe(2)
    expect(c!.url).toBe("https://x.com")
  })

  test("preserves findings array even when other fields are missing", () => {
    const findings = [
      {
        findingId: "f1",
        ruleId: "r1",
        passed: false,
        category: "typography",
        severity: "warning",
        property: "font-size",
        expected: "16px",
        actual: "12px",
        description: "too small",
        element: null,
        source: { status: "unavailable" },
      },
    ]
    const r = {
      url: "https://x.com",
      findings,
    }
    const c = coerceReport(r)
    expect(c).not.toBeNull()
    expect(c!.findings).toHaveLength(findings.length)
    expect((c!.findings[0] as { findingId?: string }).findingId).toBe(
      "f1",
    )
    expect(c!.summary.passed).toBe(0)
  })

  test("fills missing errors with empty array", () => {
    const r = {
      url: "u",
      summary: { passed: 1, failed: 0, errors: 0, warnings: 0, info: 0 },
      findings: [],
    }
    const c = coerceReport(r)
    expect(c).not.toBeNull()
    expect(c!.errors).toEqual([])
  })

  test("uses current Date.now when timestamp missing or wrong type", () => {
    const r = {
      url: "u",
      summary: {},
      findings: [],
      errors: [],
      timestamp: "not-a-number",
    }
    const before = Date.now()
    const c = coerceReport(r)!
    expect(typeof c.timestamp).toBe("number")
    expect(c.timestamp).toBeGreaterThanOrEqual(before)
  })

  test("empty url becomes empty string rather than undefined", () => {
    const r = {
      findings: [],
    }
    const c = coerceReport(r)!
    expect(c.url).toBe("")
  })
})