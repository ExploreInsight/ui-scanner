// ** import types
import type { SourceContext } from "@ui-scanner/bridge-protocol"

export type RuleCategory =
  | "typography"
  | "spacing"
  | "border-radius"
  | "colors"
  | "component"
  | "layout"

export type RuleOperator = "exact" | "regex" | "range" | "oneOf" | "exists"

export type RuleSeverity = "error" | "warning" | "info"

export interface DesignRule {
  id: string
  category: RuleCategory
  property: string
  selector: string
  operator: RuleOperator
  expected: unknown
  tolerance?: number
  severity: RuleSeverity
  description: string
}

export interface ElementIdentity {
  scanId: string
  tagName: string
  cssPath: string | null
  id: string | null
  classNames: string[]
  textPreview: string | null
  bounds: {
    x: number
    y: number
    width: number
    height: number
  }
}

export interface ElementStyles {
  tag: string
  className: string
  styles: Record<string, string>
  index: number
  identity: ElementIdentity | null
}

// ─── V2.8 hardened model ─────────────────────────────────────────────
// Spec §Data Types defines AuditReport + AuditFinding with:
//   schemaVersion: 2 (literal)
//   summary block
//   viewport block
//   source field on each finding
//
// DriftResult/DriftReport (V1) are renamed. No back-compat alias:
// context/progress-tracker.md documents the migration.

export type AuditSchemaVersion = 2

export interface ReportSummary {
  passed: number
  failed: number
  errors: number
  warnings: number
  info: number
  sourceResolved: number
  sourcePartial: number
  sourceUnavailable: number
  sourceError: number
}

export interface ReportViewport {
  width: number
  height: number
  devicePixelRatio: number
}

export interface AuditFinding {
  findingId: string
  ruleId: string
  passed: boolean
  category: RuleCategory
  severity: RuleSeverity
  element: ElementIdentity | null
  property: string
  expected: unknown
  actual: string | null
  description: string
  source: SourceContext
}

export type RuleSourceKind = "default" | "user"

export interface AuditReport {
  schemaVersion: AuditSchemaVersion
  url: string
  timestamp: number
  viewport: ReportViewport
  ruleSource: RuleSourceKind
  rulesEvaluated: number
  elementsEvaluated: number
  summary: ReportSummary
  errors: ScanError[]
  findings: AuditFinding[]
}

// ─── Named scan error codes (spec §Error Handling) ──────────────────
// Wire-level enum so popup + UI + log can branch on category, not on
// message string.

export type ScanErrorCode =
  | "SCAN_FAILED"
  | "RULE_VALIDATION_FAILED"
  | "INVALID_SELECTOR"
  | "BRIDGE_UNAVAILABLE"
  | "BRIDGE_TIMEOUT"
  | "SOURCE_MAPPING_FAILED"
  | "REPORT_FORMAT_FAILED"
  | "NO_ACTIVE_TAB"
  | "CONTENT_SCRIPT_MISSING"

export interface ScanError {
  code: ScanErrorCode
  message: string
  detail?: string
}

export const SCAN_ERROR_CODES: readonly ScanErrorCode[] = [
  "SCAN_FAILED",
  "RULE_VALIDATION_FAILED",
  "INVALID_SELECTOR",
  "BRIDGE_UNAVAILABLE",
  "BRIDGE_TIMEOUT",
  "SOURCE_MAPPING_FAILED",
  "REPORT_FORMAT_FAILED",
  "NO_ACTIVE_TAB",
  "CONTENT_SCRIPT_MISSING",
] as const

export function isScanErrorCode(value: unknown): value is ScanErrorCode {
  return (
    typeof value === "string" &&
    (SCAN_ERROR_CODES as readonly string[]).includes(value)
  )
}
