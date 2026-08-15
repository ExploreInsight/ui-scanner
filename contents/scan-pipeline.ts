// ** import types
import type {
  AuditReport,
  ReportSummary,
  ReportViewport,
  RuleSourceKind,
  ScanError,
  ScanErrorCode,
} from "../rules/types"

// ** import lib
import { evaluateRules } from "../rules/evaluate-rules"
import { extractStyles } from "./dom-extractor"
import { ScanIdentityRegistry } from "./element-identity"
import { SourceBridgeClient } from "./source-bridge-client"
import {
  applySourcesToFindings,
  collectFailedScanIds,
} from "../source-mapping"
import { type SourceContext } from "@ui-scanner/bridge-protocol"
import { wireToRule, type ExtractedStyles, type WireRule } from "./types"

export interface RunScanInput {
  selectors: string[]
  properties: string[]
  rules: WireRule[]
  ruleSource?: RuleSourceKind
}

export interface RunScanResult {
  report: AuditReport
  error?: ScanError
  /** Whichever bridge outcome we observed, for callers that want to log it. */
  bridgeStatus: "ok" | "unavailable" | "timeout" | "skipped"
}

/**
 * Run a complete scan: extract DOM styles, evaluate rules, resolve
 * sources through the React bridge. Errors propagate as RunScanResult.error
 * with a named ScanErrorCode; no path silently produces zero findings
 * unless the page truly has zero failing elements.
 */
export async function runScan(
  input: RunScanInput,
  options: {
    bridgeClient?: SourceBridgeClient
    context?: ScanIdentityRegistry
  } = {},
): Promise<RunScanResult> {
  const context = options.context ?? new ScanIdentityRegistry()
  try {
    const result = await executePipeline(input, context, options.bridgeClient)
    context.clearAll()
    return result
  } catch (e) {
    context.clearAll()
    return {
      report: emptyReport(input.ruleSource ?? "default"),
      error: toScanError(e),
      bridgeStatus: "skipped",
    }
  }
}

async function executePipeline(
  input: RunScanInput,
  context: ScanIdentityRegistry,
  bridgeClient?: SourceBridgeClient,
): Promise<RunScanResult> {
  const rules = input.rules.map(wireToRule)
  const selectors = [...new Set(rules.map((r) => r.selector))]
  const properties = [...new Set(rules.map((r) => r.property))]

  const { extracted, errors: extractionErrors, invalidSelectors } =
    extractStyles(selectors, properties, context)

  // Per-spec: invalid selectors do not abort the scan. They produce
  // named errors on the report. Rules whose selector is invalid are
  // FILTERED OUT before evaluation — they are not interpreted as
  // "no matching elements" design violations. Empty-match selectors
  // (valid CSS that simply matched nothing) DO produce the normal
  // no-match finding, distinguishing the two cases.
  const evaluableRules = rules.filter(
    (r) => !invalidSelectors.has(r.selector),
  )
  const report = evaluateRules(evaluableRules, extracted, {
    url: window.location.href,
    viewport: currentViewport(),
    ruleSource: input.ruleSource ?? "default",
  })
  report.errors = extractionErrors.map((err) => ({
    code: err.code,
    message: err.message,
    detail: `selector: ${err.selector}`,
  }))

  const failedIds = collectFailedScanIds(report.findings)
  if (failedIds.length === 0) {
    applySourcesToFindings(report.findings, new Map(), { failedOnly: false })
    return { report, bridgeStatus: "skipped" }
  }

  const client = bridgeClient ?? new SourceBridgeClient()
  let bridgeStatus: RunScanResult["bridgeStatus"] = "ok"
  let sources: Map<string, SourceContext> = new Map()
  let bridgeError: ScanError | null = null
  try {
    const res = await client.requestSources(failedIds)
    sources = res.sources
    bridgeStatus = res.bridgeStatus
    if (res.bridgeStatus === "timeout") {
      bridgeError = {
        code: "BRIDGE_TIMEOUT",
        message:
          "source bridge did not complete within the global deadline; partial mappings were preserved",
      }
    } else if (res.bridgeStatus === "unavailable") {
      bridgeError = {
        code: "BRIDGE_UNAVAILABLE",
        message: "no React bridge listening on this page",
      }
    }
  } catch (e) {
    bridgeStatus = "unavailable"
    bridgeError = {
      code: "SOURCE_MAPPING_FAILED",
      message: e instanceof Error ? e.message : "source bridge threw",
    }
  }
  if (bridgeError) report.errors.push(bridgeError)

  // Apply sources to every failed finding. CRITICAL: do NOT overwrite
  // a finding's source if it's already a real (resolved/partial/error)
  // mapping — fallback only fills the unresolved slots. Recompute the
  // summary from the final source states so summary counts match what
  // the user actually sees on each card.
  const applyResult = applySourcesToFindings(report.findings, sources, {
    failedOnly: true,
    preserveExisting: true,
  })
  report.summary.sourceResolved = applyResult.resolved
  report.summary.sourcePartial = applyResult.partial
  report.summary.sourceUnavailable = applyResult.unavailable
  report.summary.sourceError = applyResult.error

  return { report, bridgeStatus }
}

export function emptyReport(ruleSource: RuleSourceKind): AuditReport {
  const summary: ReportSummary = {
    passed: 0,
    failed: 0,
    errors: 0,
    warnings: 0,
    info: 0,
    sourceResolved: 0,
    sourcePartial: 0,
    sourceUnavailable: 0,
    sourceError: 0,
  }
  const viewport: ReportViewport = currentViewport()
  return {
    schemaVersion: 2,
    url: typeof window !== "undefined" ? window.location.href : "",
    timestamp: Date.now(),
    viewport,
    ruleSource,
    rulesEvaluated: 0,
    elementsEvaluated: 0,
    summary,
    errors: [],
    findings: [],
  }
}

function currentViewport(): ReportViewport {
  if (typeof window === "undefined") {
    return { width: 0, height: 0, devicePixelRatio: 0 }
  }
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
  }
}

export function toScanError(e: unknown): ScanError {
  if (e instanceof Error) {
    const code = (e as Error & { scanErrorCode?: ScanErrorCode }).scanErrorCode
    return {
      code: code ?? "SCAN_FAILED",
      message: e.message,
      detail: e.stack,
    }
  }
  return { code: "SCAN_FAILED", message: String(e) }
}

export function classifyExtractionError(e: unknown): ScanErrorCode {
  if (e instanceof Error && /invalid selector/i.test(e.message)) {
    return "INVALID_SELECTOR"
  }
  return "SCAN_FAILED"
}
