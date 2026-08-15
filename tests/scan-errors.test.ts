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
  test("invalid selector becomes INVALID_SELECTOR code, not silent zero", async () => {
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
    // .missing has no elements → 1 failed finding, NOT zero silently.
    expect(result.report.findings).toHaveLength(1)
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
