// ** import types
import type { AuditReport } from "../rules/types"

interface ReportValidationFailure {
  ok: false
  reason: string
  fields: string[]
}

interface ReportValidationSuccess {
  ok: true
}

export function validateReport(value: unknown):
  | ReportValidationSuccess
  | ReportValidationFailure {
  if (typeof value !== "object" || value === null) {
    return { ok: false, reason: "report is not an object", fields: [] }
  }
  const r = value as Record<string, unknown>
  const missing: string[] = []
  if (!r["summary"] || typeof r["summary"] !== "object") {
    missing.push("summary")
  }
  if (!Array.isArray(r["findings"])) {
    missing.push("findings")
  }
  if (!Array.isArray(r["errors"])) {
    missing.push("errors")
  }
  if (typeof r["url"] !== "string") {
    missing.push("url")
  }
  if (missing.length > 0) {
    return {
      ok: false,
      reason: "content script returned a malformed report",
      fields: missing,
    }
  }
  return { ok: true }
}

export function isValidReport(value: unknown): value is AuditReport {
  return validateReport(value).ok
}

/**
 * Coerce a partial/malformed response into a usable AuditReport.
 * Used as a fallback when validateReport flags a missing field —
 * missing fields are filled with safe defaults so the popup can
 * still render whatever findings came through.
 */
export function coerceReport(value: unknown): AuditReport | null {
  if (typeof value !== "object" || value === null) return null
  const r = value as Record<string, unknown>
  if (!Array.isArray(r["findings"])) return null
  const summary: AuditReport["summary"] =
    (r["summary"] as AuditReport["summary"] | undefined) ?? {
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
  return {
    schemaVersion: 2,
    url: typeof r["url"] === "string" ? (r["url"] as string) : "",
    timestamp:
      typeof r["timestamp"] === "number"
        ? (r["timestamp"] as number)
        : Date.now(),
    viewport: {
      width: 0,
      height: 0,
      devicePixelRatio: 0,
    },
    ruleSource: "default",
    rulesEvaluated: 0,
    elementsEvaluated: 0,
    summary,
    errors: Array.isArray(r["errors"])
      ? (r["errors"] as unknown as AuditReport["errors"])
      : [],
    findings: r["findings"] as unknown as AuditReport["findings"],
  }
}