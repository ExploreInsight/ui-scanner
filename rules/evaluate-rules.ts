// ** import types
import type {
  AuditFinding,
  AuditReport,
  DesignRule,
  ReportSummary,
  ReportViewport,
  RuleSourceKind,
} from "./types"
import type { ExtractedStyles } from "../contents/types"

// ** import lib
import { getComparator } from "./comparator-registry"
import { readProperty } from "./normalize"

// ─── Finding identity (V2.8) ──────────────────────────────────────────
// findingId must be stable per finding output, unique per violation,
// and deterministic from rule + element. The same ruleId may produce
// many findingIds (one per element). The same element may fail many
// ruleIds. Both happen.
//
// formula:
//   with identity   → `${ruleId}:${scanId}`
//   no-match finding → `${ruleId}:no-match:${selectorHash}`
//
// selectorHash is a stable 8-char hash of the rule selector so two no-match
// results of the same rule+selector stay distinct from other no-matches.

function makeFindingId(
  ruleId: string,
  scanId: string | null,
  selector: string,
): string {
  if (scanId) return `${ruleId}:${scanId}`
  return `${ruleId}:no-match:${hashSelector(selector)}`
}

function hashSelector(selector: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < selector.length; i++) {
    h ^= selector.charCodeAt(i)
    h = (h * 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, "0").slice(0, 8)
}

// ─── Public entry ────────────────────────────────────────────────────

export interface EvaluateOptions {
  url?: string
  viewport?: ReportViewport
  ruleSource?: RuleSourceKind
}

export function evaluateRules(
  rules: DesignRule[],
  styles: ExtractedStyles[],
  options: string | EvaluateOptions = {},
): AuditReport {
  const opts = normalizeOptions(options)

  const styleMap = new Map<string, ExtractedStyles>()
  let elementsEvaluated = 0
  for (const s of styles) {
    styleMap.set(s.selector, s)
    elementsEvaluated += s.elements.length
  }

  const findings: AuditFinding[] = []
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

  for (const rule of rules) {
    const extracted = styleMap.get(rule.selector)

    if (!extracted || extracted.elements.length === 0) {
      findings.push({
        findingId: makeFindingId(rule.id, null, rule.selector),
        ruleId: rule.id,
        passed: false,
        property: rule.property,
        expected: rule.expected,
        actual: null,
        severity: rule.severity,
        category: rule.category,
        description: `${rule.description} — no matching elements found for selector \`${rule.selector}\``,
        element: null,
        source: { status: "unavailable" },
      })
      summary.failed += 1
      bumpSeverity(summary, rule.severity)
      continue
    }

    for (const element of extracted.elements) {
      const finding = evaluateOne(rule, element)
      findings.push(finding)
      if (finding.passed) summary.passed += 1
      else {
        summary.failed += 1
        bumpSeverity(summary, rule.severity)
      }
    }
  }

  const viewport: ReportViewport = opts.viewport ?? {
    width: 0,
    height: 0,
    devicePixelRatio: 0,
  }

  return {
    schemaVersion: 2,
    url: opts.url ?? "",
    timestamp: Date.now(),
    viewport,
    ruleSource: opts.ruleSource ?? "default",
    rulesEvaluated: rules.length,
    elementsEvaluated,
    summary,
    errors: [],
    findings,
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────

function normalizeOptions(
  value: string | EvaluateOptions,
): Required<Pick<EvaluateOptions, "ruleSource">> & EvaluateOptions {
  if (typeof value === "string") {
    return { ruleSource: "default", url: value }
  }
  return { ruleSource: value.ruleSource ?? "default", ...value }
}

function bumpSeverity(summary: ReportSummary, severity: AuditFinding["severity"]): void {
  if (severity === "error") summary.errors += 1
  else if (severity === "warning") summary.warnings += 1
  else summary.info += 1
}

function evaluateOne(
  rule: DesignRule,
  element: import("./types").ElementStyles,
): AuditFinding {
  // rawValue is what the browser returned from getComputedStyle.
  // normalizedValue is what the comparator sees (post-style-normalization).
  // Reporting carries rawValue so the user/agent sees the original
  // computed string; the comparator sees the normalized form.
  const rawValue = element.styles[rule.property] ?? null
  const normalizedValue = readProperty(element, rule.property)
  const comparator = getComparator(rule.operator)

  const base = {
    findingId: makeFindingId(
      rule.id,
      element.identity?.scanId ?? null,
      rule.selector,
    ),
    ruleId: rule.id,
    property: rule.property,
    expected: rule.expected,
    actual: rawValue,
    severity: rule.severity,
    category: rule.category,
    description: rule.description,
    element: element.identity,
    source: { status: "unavailable" as const },
  }

  if (!comparator) {
    return { ...base, passed: false }
  }

  const comparison = comparator(normalizedValue, rule.expected, rule.tolerance)
  return { ...base, passed: comparison.passed }
}
