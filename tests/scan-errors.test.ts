import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { Window } from "happy-dom"

// ** import lib
import { runScan } from "../contents/scan-pipeline"
import { SourceBridgeClient } from "../contents/source-bridge-client"
import { ScanIdentityRegistry } from "../contents/element-identity"
import type { WireRule } from "../contents/types"

const happyWindow = new Window()
const happyDocument = happyWindow.document
const savedGlobals = {
  document: (globalThis as unknown as Record<string, unknown>)["document"],
  window: (globalThis as unknown as Record<string, unknown>)["window"],
  getComputedStyle: (globalThis as unknown as Record<string, unknown>)[
    "getComputedStyle"
  ],
}

function setGlobals(): void {
  ;(globalThis as unknown as Record<string, unknown>)["document"] =
    happyDocument
  ;(globalThis as unknown as Record<string, unknown>)["window"] = happyWindow
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    happyWindow.getComputedStyle.bind(happyWindow)
}

function clearGlobals(): void {
  ;(globalThis as unknown as Record<string, unknown>)["document"] =
    savedGlobals.document
  ;(globalThis as unknown as Record<string, unknown>)["window"] =
    savedGlobals.window
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    savedGlobals.getComputedStyle
}

beforeEach(() => {
  setGlobals()
  happyDocument.body.innerHTML = ""
})

afterEach(() => {
  clearGlobals()
})

function makeRule(partial: Partial<WireRule>): WireRule {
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

describe("runScan error propagation", () => {
  test("valid selector with zero matches → normal no-match finding", async () => {
    // .missing is a syntactically valid selector that simply matches
    // no element. This is NOT an INVALID_SELECTOR; it is a normal
    // "no matching elements" finding. Distinguishing the two cases
    // is part of the V2 architecture.
    happyDocument.body.innerHTML = "<div></div>"
    const context = new ScanIdentityRegistry()
    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({
            id: "no-match",
            selector: ".missing",
          }),
        ],
      },
      { context },
    )
    expect(result.error).toBeUndefined()
    expect(result.report.errors).toHaveLength(0)
    expect(result.report.findings).toHaveLength(1)
    expect(result.report.summary.failed).toBe(1)
    expect(result.report.findings[0]?.description).toContain(
      "no matching elements",
    )
  })

  test("syntactically invalid selector → INVALID_SELECTOR error AND no design finding", async () => {
    // ">>" is a syntactically invalid CSS selector. The pipeline must
    // stamp INVALID_SELECTOR on report.errors AND must NOT also emit
    // a "no matching elements" finding for that rule. Inflating
    // failed-counts with config errors was a V2.8 bug.
    happyDocument.body.innerHTML = "<div></div>"
    const context = new ScanIdentityRegistry()
    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({
            id: "broken-selector",
            selector: ">>invalid<<",
          }),
          makeRule({
            id: "valid-no-match",
            selector: ".missing",
          }),
        ],
      },
      { context },
    )
    expect(result.error).toBeUndefined()
    expect(result.report.errors).toHaveLength(1)
    expect(result.report.errors[0]?.code).toBe("INVALID_SELECTOR")
    expect(result.report.errors[0]?.detail).toContain(">>invalid<<")
    // The invalid selector rule is NOT evaluated — its finding is
    // not in the report. The valid no-match rule IS evaluated.
    expect(result.report.findings).toHaveLength(1)
    expect(result.report.findings[0]?.ruleId).toBe("valid-no-match")
    expect(result.report.summary.failed).toBe(1)
  })

  test("success with zero failures still completes", async () => {
    happyDocument.body.innerHTML =
      '<h1 style="font-size: 16px; font-family: system-ui; line-height: 1.5">x</h1>'
    const context = new ScanIdentityRegistry()
    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({ id: "ok", selector: "h1", expected: "16px" }),
        ],
      },
      { context },
    )
    expect(result.error).toBeUndefined()
    expect(result.report.summary.failed).toBe(0)
    expect(result.report.summary.passed).toBeGreaterThan(0)
    expect(result.bridgeStatus).toBe("skipped")
  })

  test("extraction failure turns into named error on the report", async () => {
    happyDocument.body.innerHTML = "<div></div>"
    const context = new ScanIdentityRegistry()

    // Patch querySelectorAll to throw on the first call, so the
    // extractor captures the INVALID_SELECTOR error and the report
    // surfaces it as a named code rather than silently producing zero.
    const original = happyDocument.querySelectorAll.bind(happyDocument)
    let calls = 0
    ;(happyDocument as unknown as { querySelectorAll: (s: string) => unknown }).querySelectorAll =
      function (s: string) {
        calls += 1
        if (calls === 1) {
          throw new Error("simulated invalid selector crash")
        }
        return original(s)
      }

    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({
            id: "broken",
            selector: "h1",
          }),
        ],
      },
      { context },
    )
    expect(result.error).toBeUndefined()
    expect(result.report.errors).toHaveLength(1)
    expect(result.report.errors[0]?.code).toBe("INVALID_SELECTOR")
  })

  test("bridge unavailable does not fail the scan", async () => {
    happyDocument.body.innerHTML =
      '<h1 style="font-size: 12px">tiny h1</h1>'
    const context = new ScanIdentityRegistry()
    const client = new SourceBridgeClient({
      handshakeTimeoutMs: 20,
      timeoutMs: 50,
    })
    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [makeRule({ id: "font-size", expected: "16px" })],
      },
      { context, bridgeClient: client },
    )
    expect(result.error).toBeUndefined()
    expect(result.report.summary.failed).toBeGreaterThan(0)
    expect(result.bridgeStatus).toBe("unavailable")
    const failure = result.report.findings.find((f) => !f.passed)!
    expect(failure.source.status).toBe("unavailable")
  })

  test("partial bridge response keeps unresolved findings valid", async () => {
    // We mimic a bridge that only returns one mapping and an
    // unavailable for the rest. The evaluator should still emit both
    // findings; only the source on one of them is resolved.
    happyDocument.body.innerHTML =
      '<h1 style="font-size: 12px">a</h1><h1 style="font-size: 12px">b</h1>'

    const context = new ScanIdentityRegistry()
    const stubClient = new SourceBridgeClient({
      handshakeTimeoutMs: 20,
      timeoutMs: 200,
    })
    // We replace the bridge entirely with a manual map for this
    // test — only one element gets a real source.
    const fakeSourceMaps = new Map<string, import("@ui-scanner/bridge-protocol").SourceContext>(
      [
        [
          "ua-stub-resolved",
          {
            status: "resolved",
            framework: "react",
            componentName: "Foo",
            filePath: "/src/Foo.tsx",
            lineNumber: 1,
          },
        ],
      ],
    )
    const fakeClient = {
      requestSources: async (
        ids: string[],
      ): Promise<import("../contents/source-bridge-client").SourceBridgeResult> => {
        const sources = new Map<
          string,
          import("@ui-scanner/bridge-protocol").SourceContext
        >()
        for (const id of ids) {
          const found = fakeSourceMaps.get(id)
          sources.set(
            id,
            found ?? { status: "unavailable" },
          )
        }
        return {
          sources,
          timedOut: false,
          bridgeStatus: "ok",
          handshakeOk: true,
        }
      },
    } as unknown as SourceBridgeClient

    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({
            id: "font-size",
            selector: "h1",
            expected: "16px",
          }),
        ],
      },
      { context, bridgeClient: fakeClient },
    )
    expect(result.error).toBeUndefined()
    expect(result.report.findings).toHaveLength(2)
    const failures = result.report.findings.filter((f) => !f.passed)
    expect(failures).toHaveLength(2)
    for (const f of failures) {
      expect(f.source).toBeDefined()
    }
    // At least one resolved / one unavailable.
    expect(
      result.report.summary.sourceResolved +
        result.report.summary.sourceUnavailable,
    ).toBe(2)
    void stubClient
  })

  test("partial resolved mappings survive a later timeout (REGRESSION)", async () => {
    // The V2.8 implementation used to overwrite every failed finding's
    // source with fallback unavailable when bridgeStatus !== "ok". That
    // destroyed partial results: a first batch could resolve real React
    // sources, a second batch could time out, and the resolved mappings
    // were silently erased while the summary still claimed them as
    // resolved. This regression locks the new contract: resolved
    // mappings stay, only unresolved ids become unavailable.
    happyDocument.body.innerHTML = Array.from(
      { length: 3 },
      (_, i) => `<h1 style="font-size: 12px">x${i}</h1>`,
    ).join("")

    const context = new ScanIdentityRegistry()

    // Build the bridge mock AFTER runScan has captured real scan-ids.
    // We construct a Sources map keyed by the real ids the extractor
    // will produce.
    let fakeSourceMaps: Map<
      string,
      import("@ui-scanner/bridge-protocol").SourceContext
    > = new Map()

    const fakeClient = {
      requestSources: async (
        ids: string[],
      ): Promise<import("../contents/source-bridge-client").SourceBridgeResult> => {
        const sources = new Map<
          string,
          import("@ui-scanner/bridge-protocol").SourceContext
        >()
        // Resolve the first two ids, leave the rest unavailable.
        ids.forEach((id, idx) => {
          if (idx === 0) {
            sources.set(id, {
              status: "resolved",
              framework: "react",
              componentName: "Alpha",
              filePath: "/src/Alpha.tsx",
              lineNumber: 10,
            })
          } else if (idx === 1) {
            sources.set(id, {
              status: "resolved",
              framework: "react",
              componentName: "Beta",
              filePath: "/src/Beta.tsx",
              lineNumber: 20,
            })
          } else {
            sources.set(id, { status: "unavailable" })
          }
        })
        fakeSourceMaps = sources
        return {
          sources,
          timedOut: true,
          bridgeStatus: "timeout",
          handshakeOk: true,
        }
      },
    } as unknown as SourceBridgeClient

    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({
            id: "font-size",
            selector: "h1",
            expected: "16px",
          }),
        ],
      },
      { context, bridgeClient: fakeClient },
    )

    expect(result.error).toBeUndefined()
    expect(result.bridgeStatus).toBe("timeout")
    const failures = result.report.findings.filter((f) => !f.passed)
    expect(failures.length).toBe(3)
    const resolved = failures.filter((f) => f.source.status === "resolved")
    expect(resolved.length).toBe(2)
    // The two resolved mappings stay even though bridgeStatus is
    // "timeout". The third falls back to unavailable.
    expect(result.report.summary.sourceResolved).toBe(2)
    expect(result.report.summary.sourceUnavailable).toBe(1)
    void fakeSourceMaps
  })
})

describe("per-scan getComputedStyle cache", () => {
  test("same element matched by multiple selectors reads getComputedStyle exactly once", async () => {
    happyDocument.body.innerHTML = `
      <div class="card"><h1 class="title">t1</h1></div>
      <div class="card"><h1 class="title">t2</h1></div>
    `
    // Two h1 nodes total. Three selectors that all hit at least one
    // h1 — without the cache, getComputedStyle would be called at
    // least 6 times (h1 × 3 selectors). With the cache: exactly 2.
    let reads = 0
    const win = (
      globalThis as unknown as {
        window: { getComputedStyle: (el: Element) => CSSStyleDeclaration }
      }
    ).window
    const originalGCS = win.getComputedStyle.bind(win)
    win.getComputedStyle = (el: Element) => {
      reads += 1
      return originalGCS(el)
    }

    try {
      const context = new ScanIdentityRegistry()
      const result = await runScan(
        {
          selectors: [],
          properties: [],
          rules: [
            makeRule({ id: "h1-font", selector: "h1", expected: "16px" }),
            makeRule({ id: "h1-family", selector: "h1.title", expected: "x" }),
            makeRule({ id: "card-h1", selector: ".card h1", expected: "x" }),
          ],
        },
        { context },
      )
      expect(result.report.findings.length).toBeGreaterThan(0)
      // Two unique h1 nodes, each read exactly once.
      expect(reads).toBe(2)
    } finally {
      win.getComputedStyle = originalGCS
    }
  })

  test("unique reads scale with unique elements, not selector×element cardinality", async () => {
    happyDocument.body.innerHTML = Array.from(
      { length: 4 },
      (_, i) => `<span class="row" id="r${i}">x${i}</span>`,
    ).join("")

    let reads = 0
    const win = (
      globalThis as unknown as {
        window: { getComputedStyle: (el: Element) => CSSStyleDeclaration }
      }
    ).window
    const originalGCS = win.getComputedStyle.bind(win)
    win.getComputedStyle = (el: Element) => {
      reads += 1
      return originalGCS(el)
    }

    try {
      const context = new ScanIdentityRegistry()
      const result = await runScan(
        {
          selectors: [],
          properties: [],
          rules: [
            // 4 elements × 5 selectors = 20 selector-element matches.
            makeRule({ id: "a", selector: ".row", expected: "x" }),
            makeRule({ id: "b", selector: "span.row", expected: "x" }),
            makeRule({ id: "c", selector: "[class*='row']", expected: "x" }),
            makeRule({ id: "d", selector: "body > .row", expected: "x" }),
            makeRule({ id: "e", selector: "span", expected: "x" }),
          ],
        },
        { context },
      )
      // Without the cache this would be 20+ reads. With the cache: 4.
      expect(reads).toBe(4)
      expect(result.report.findings.length).toBeGreaterThan(0)
    } finally {
      win.getComputedStyle = originalGCS
    }
  })

  test("per-scan cache: a fresh scan re-reads even on the same element", async () => {
    happyDocument.body.innerHTML = '<h1 style="font-size:12px">x</h1>'
    const context = new ScanIdentityRegistry()
    const first = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({ id: "h1", selector: "h1", expected: "16px" }),
        ],
      },
      { context },
    )
    expect(first.report.findings).toHaveLength(1)

    // Replace the h1 with a brand new node. The new scan must
    // re-read its computed style because the WeakMap entry from the
    // first scan was tied to the original (now-detached) node.
    happyDocument.body.innerHTML = '<h1 style="font-size:12px">y</h1>'
    const context2 = new ScanIdentityRegistry()
    const second = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({ id: "h1", selector: "h1", expected: "16px" }),
        ],
      },
      { context: context2 },
    )
    expect(second.report.findings).toHaveLength(1)
  })
})

describe("evaluator → grouping → report integration", () => {
  test("rule grouping from real evaluator output groups per rule not per element", async () => {
    happyDocument.body.innerHTML = Array.from(
      { length: 3 },
      (_, i) => `<td style="padding: ${i % 2 === 0 ? "8px" : "0px"}">c${i}</td>`,
    ).join("")

    const context = new ScanIdentityRegistry()
    const result = await runScan(
      {
        selectors: [],
        properties: [],
        rules: [
          makeRule({
            id: "cell-padding",
            selector: "td",
            expected: "8px",
          }),
        ],
      },
      { context },
    )
    expect(result.error).toBeUndefined()
    expect(result.report.summary.failed).toBeGreaterThan(0)
    // Group by rule id — should produce one group with N findings.
    const { groupFailedFindings } = await import("../report/group-findings")
    const groups = groupFailedFindings(result.report, "rule")
    expect(groups).toHaveLength(1)
    expect(groups[0]?.findings.length).toBeGreaterThan(0)
    // Each finding has its own findingId.
    const ids = new Set(groups[0]?.findings.map((f) => f.findingId) ?? [])
    expect(ids.size).toBe(groups[0]?.findings.length ?? 0)
  })
})
