// Regression coverage for the V2 closure fixes.
// One describe block per fix — minimal, contract-only.

import { describe, expect, test } from "bun:test"
import { afterEach, beforeEach } from "bun:test"
import { Window } from "happy-dom"

// ** import types
import type { DesignRule } from "../rules/types"
import type { WireRule } from "../contents/types"

// ** import lib
import { compareExact } from "../rules/comparators/exact"
import { DEFAULT_RULES } from "../rules/default-rules"
import { evaluateRules } from "../rules/evaluate-rules"
import { runScan } from "../contents/scan-pipeline"
import { ScanIdentityRegistry } from "../contents/element-identity"
import {
  serializeExpectedForReport,
} from "../contents/types"
import { formatRaw } from "../report/format-raw"
import { formatMarkdown } from "../report/format-markdown"
import { formatPrompt } from "../report/format-prompt"

// ───────────────────────────────────────────────────────────────────────
// Fix 1 — expected-value serialization
// ───────────────────────────────────────────────────────────────────────

describe("serializeExpectedForReport", () => {
  test("RegExp renders as JS-literal /source/flags (not {})", () => {
    expect(serializeExpectedForReport(/^16px$/)).toBe("/^16px$/")
    expect(serializeExpectedForReport(/^16px$/i)).toBe("/^16px$/i")
  })
  test("string renders as JSON-quoted", () => {
    expect(serializeExpectedForReport("16px")).toBe('"16px"')
  })
  test("range object renders as {min, max}", () => {
    expect(serializeExpectedForReport({ min: 12, max: 16 })).toBe(
      "{min: 12, max: 16}",
    )
  })
  test("oneOf array renders bracketed", () => {
    expect(serializeExpectedForReport(["flex", "grid"])).toBe(
      '["flex", "grid"]',
    )
  })
  test("number renders as its string", () => {
    expect(serializeExpectedForReport(16)).toBe("16")
  })
})

describe("formatters render RegExp expected (no {})", () => {
  function reportWithRegexExpected(): import("../rules/types").AuditReport {
    return {
      schemaVersion: 2,
      url: "u",
      timestamp: 0,
      viewport: { width: 0, height: 0, devicePixelRatio: 0 },
      ruleSource: "default",
      rulesEvaluated: 1,
      elementsEvaluated: 1,
      summary: {
        passed: 0,
        failed: 1,
        errors: 1,
        warnings: 0,
        info: 0,
        sourceResolved: 0,
        sourcePartial: 0,
        sourceUnavailable: 0,
        sourceError: 0,
      },
      errors: [],
      findings: [
        {
          findingId: "rx:ua-1",
          ruleId: "rx",
          passed: false,
          category: "typography",
          severity: "error",
          element: null,
          property: "font-size",
          expected: /^1[46]px$/i,
          actual: "12px",
          description: "rx",
          source: { status: "unavailable" },
        },
      ],
    }
  }

  test("formatRaw does not emit {} for RegExp", () => {
    const raw = formatRaw(reportWithRegexExpected())
    expect(raw).not.toContain('"expected":{}')
    expect(raw).toContain("/^1[46]px$/i")
  })
  test("formatMarkdown Expected line shows readable regex", () => {
    const md = formatMarkdown(reportWithRegexExpected())
    expect(md).toContain("Expected: `/^1[46]px$/i`")
    expect(md).not.toContain("Expected: `{}`")
  })
  test("formatPrompt Expected line shows readable regex", () => {
    const p = formatPrompt(reportWithRegexExpected())
    expect(p).toContain("Expected: `/^1[46]px$/i`")
    expect(p).not.toContain("Expected: `{}`")
  })
})

// ───────────────────────────────────────────────────────────────────────
// Fix 2 — ruleSource threading
// ───────────────────────────────────────────────────────────────────────

const happyWindow = new Window()
const happyDocument = happyWindow.document

beforeEach(() => {
  ;(globalThis as unknown as Record<string, unknown>)["document"] =
    happyDocument
  ;(globalThis as unknown as Record<string, unknown>)["window"] = happyWindow
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    happyWindow.getComputedStyle.bind(happyWindow)
  happyDocument.body.innerHTML = ""
})

afterEach(() => {
  happyDocument.body.innerHTML = ""
})

function makeWireRule(partial: Partial<WireRule>): WireRule {
  return {
    id: partial.id ?? "rule-1",
    category: partial.category ?? "typography",
    property: partial.property ?? "font-size",
    selector: partial.selector ?? "h1",
    operator: partial.operator ?? "exact",
    expected: partial.expected ?? "16px",
    severity: partial.severity ?? "error",
    description: partial.description ?? "rule",
    tolerance: partial.tolerance,
  }
}

describe("runScan carries ruleSource into AuditReport", () => {
  test("default ruleSource when none provided", async () => {
    happyDocument.body.innerHTML = '<h1 style="font-size:16px">x</h1>'
    const result = await runScan({
      selectors: [],
      properties: [],
      rules: [makeWireRule({ id: "ok", expected: "16px" })],
    })
    expect(result.report.ruleSource).toBe("default")
  })

  test("user ruleSource flows through from the request", async () => {
    happyDocument.body.innerHTML = '<h1 style="font-size:12px">x</h1>'
    const result = await runScan({
      selectors: [],
      properties: [],
      rules: [makeWireRule({ id: "fs", expected: "16px" })],
      ruleSource: "user",
    })
    expect(result.report.ruleSource).toBe("user")
  })
})

// ───────────────────────────────────────────────────────────────────────
// Fix 3 — preserve raw computed values
// ───────────────────────────────────────────────────────────────────────

describe("evaluateOne preserves raw actual value", () => {
  test("actual reflects the raw computed string (not the normalized form)", () => {
    // rgb() values get normalized to lowercase hex by the comparator
    // pipeline. Reporting must still show the original "rgb(...)" form.
    const rule: DesignRule = {
      id: "color",
      category: "colors",
      property: "color",
      selector: "p",
      operator: "exact",
      expected: "#ff0000",
      severity: "error",
      description: "color",
    }
    const styles = [
      {
        selector: "p",
        elements: [
          {
            tag: "p",
            className: "",
            styles: { color: "rgb(255, 0, 0)" },
            index: 0,
            identity: null,
          },
        ],
      },
    ]
    const report = evaluateRules([rule], styles, { url: "u" })
    expect(report.findings[0]?.passed).toBe(true)
    expect(report.findings[0]?.actual).toBe("rgb(255, 0, 0)")
  })

  test("null raw value (no computed style) stays null", () => {
    const rule: DesignRule = {
      id: "no-prop",
      category: "spacing",
      property: "padding",
      selector: "div",
      operator: "exists",
      expected: undefined,
      severity: "info",
      description: "no-prop",
    }
    const styles = [
      {
        selector: "div",
        elements: [
          {
            tag: "div",
            className: "",
            styles: {},
            index: 0,
            identity: null,
          },
        ],
      },
    ]
    const report = evaluateRules([rule], styles, { url: "u" })
    expect(report.findings[0]?.passed).toBe(false)
    expect(report.findings[0]?.actual).toBeNull()
  })
})

// ───────────────────────────────────────────────────────────────────────
// Fix 4 — Vite fixture is self-contained via SSR
// ───────────────────────────────────────────────────────────────────────

describe("Vite fixture renders via react-dom/server (no dist artifact)", () => {
  // Importing App directly exercises bun's TSX compiler and the
  // fixture's component tree. If this import succeeds without a
  // pre-built dist/, the test is self-contained.
  test("App renders server-side into a string with a root container", async () => {
    const { createElement } = await import("react")
    const { renderToString } = await import("react-dom/server")
    const { join } = await import("node:path")
    // The fixture has its own tsconfig and is excluded from the root one;
    // bun compiles it at runtime. Resolve via an absolute path because
    // bun:test's resolver does not follow paths into excluded directories.
    const { App } = await import(
      join(import.meta.dir, "fixtures/react-app/src/App.tsx")
    )
    const html = renderToString(createElement(App))
    expect(html).toContain("page-header")
    expect(html).toContain("product-card")
    expect(html).toContain("primary-button")
    void ScanIdentityRegistry
  })
})

// ───────────────────────────────────────────────────────────────────────
// Fix 5 — tighten default rules
// ───────────────────────────────────────────────────────────────────────

describe("default rules do not overmatch", () => {
  const gapRule = DEFAULT_RULES.find((r) => r.id === "spacing-gap-grid")!
  const cardRadius = DEFAULT_RULES.find((r) => r.id === "radius-card")!
  const inputRadius = DEFAULT_RULES.find((r) => r.id === "radius-input")!

  test("spacing-gap-grid selector uses ~= for whitespace-bounded class match", () => {
    expect(gapRule.selector).toContain("[class~='grid']")
    expect(gapRule.selector).toContain("[class~='flex']")
    expect(gapRule.selector).not.toContain("[class*=")
  })

  test("radius-card regex is anchored to the whole string", () => {
    const rx = cardRadius.expected as RegExp
    expect(rx.test("4px")).toBe(true)
    expect(rx.test("8px")).toBe(true)
    expect(rx.test("14px")).toBe(false)
    expect(rx.test("4.5px")).toBe(false)
    expect(rx.test("0px")).toBe(false)
  })

  test("radius-input regex is anchored to the whole string", () => {
    const rx = inputRadius.expected as RegExp
    expect(rx.test("4px")).toBe(true)
    expect(rx.test("6px")).toBe(true)
    expect(rx.test("14px")).toBe(false)
    expect(rx.test("4.5px")).toBe(false)
    expect(rx.test("0px")).toBe(false)
  })

  test("spacing-gap-grid selector does not match .flexible / .flexbox", () => {
    // happy-dom document.querySelectorAll is used as the source of truth
    // for selector matching semantics.
    happyDocument.body.innerHTML =
      '<div class="flexible"></div><div class="flexbox"></div><div class="flex"></div>'
    const matched = Array.from(
      happyDocument.querySelectorAll(gapRule.selector),
    )
    const classes = matched.map((el) => el.getAttribute("class"))
    expect(classes).toContain("flex")
    expect(classes).not.toContain("flexible")
    expect(classes).not.toContain("flexbox")
  })

  test("radius-card selector matches product-card / stats-card / dashboard-card", () => {
    // Regression: tightening [class*='card'] to [class~='card'] would
    // miss legitimate card-class names. Substring matching is the
    // intended behavior for this rule.
    happyDocument.body.innerHTML = `
      <div class="product-card"></div>
      <div class="stats-card"></div>
      <div class="dashboard-card"></div>
    `
    const matched = Array.from(
      happyDocument.querySelectorAll(cardRadius.selector),
    )
    expect(matched).toHaveLength(3)
  })
})

// ───────────────────────────────────────────────────────────────────────
// Fix 6 — spacing shorthand tolerance guard
// ───────────────────────────────────────────────────────────────────────

describe("compareExact tolerance path rejects CSS shorthand", () => {
  test("padding: 8px 16px vs expected 8px with tolerance 2 fails", () => {
    // Regression: parseFloat("8px 16px") === 8, parseFloat("8px") === 8,
    // so the numeric tolerance path was passing incorrectly.
    const r = compareExact("8px 16px", "8px", 2)
    expect(r.passed).toBe(false)
  })

  test("padding: 8px 16px vs expected 8px without tolerance still fails", () => {
    const r = compareExact("8px 16px", "8px")
    expect(r.passed).toBe(false)
  })

  test("single-value tolerance comparison still works", () => {
    expect(compareExact("17px", "16px", 2).passed).toBe(true)
    expect(compareExact("19px", "16px", 2).passed).toBe(false)
  })

  test("identical multi-token values still pass", () => {
    expect(compareExact("8px 16px", "8px 16px", 0).passed).toBe(true)
  })
})
