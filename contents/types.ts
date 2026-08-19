// ** import types
import type {
  DesignRule,
  RuleCategory,
  RuleOperator,
  RuleSourceKind,
  ElementIdentity,
  ElementStyles,
} from "../rules/types"

export type { ElementIdentity, ElementStyles }

export interface ExtractedStyles {
  selector: string;
  elements: ElementStyles[];
}

// ─── Wire format ──────────────────────────────────────────────────────
// chrome.tabs.sendMessage uses the structured clone algorithm, which
// drops RegExp instances. To preserve V1/V2 behaviour (rules with
// expected: /regex/) the popup serializes expected as WireRegex and the
// content script rebuilds the RegExp before evaluation. All other V2
// expected shapes (string, number, range object, string array) are
// already JSON-safe and pass through.

export interface WireRegex {
  __regex: true;
  source: string;
  flags: string;
}

export type WireExpected = string | number | WireRegex | { min: number; max: number } | string[] | null;

export interface WireRule {
  id: string;
  category: RuleCategory;
  property: string;
  selector: string;
  operator: RuleOperator;
  expected: WireExpected;
  tolerance?: number;
  severity: DesignRule["severity"];
  description: string;
}

export type ScanPageRequest = {
  type: "SCAN_PAGE";
  rules: WireRule[];
  ruleSource?: RuleSourceKind;
};

export type ScanPageResponse = {
  report: import("../rules/types").AuditReport;
  error?: import("../rules/types").ScanError;
};

export function isWireRegex(value: unknown): value is WireRegex {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as { __regex?: unknown; source?: unknown; flags?: unknown };
  return (
    obj.__regex === true &&
    typeof obj.source === "string" &&
    typeof obj.flags === "string"
  );
}

export function serializeExpected(expected: unknown): WireExpected {
  if (expected instanceof RegExp) {
    return { __regex: true, source: expected.source, flags: expected.flags };
  }
  if (expected === undefined) return null;
  if (
    typeof expected === "string" ||
    typeof expected === "number" ||
    Array.isArray(expected) ||
    (typeof expected === "object" && expected !== null)
  ) {
    return expected as WireExpected;
  }
  return String(expected)
}

export function deserializeExpected(
  operator: RuleOperator,
  wireExpected: WireExpected,
): unknown {
  switch (operator) {
    case "regex":
      if (isWireRegex(wireExpected)) {
        return new RegExp(wireExpected.source, wireExpected.flags)
      }
      if (typeof wireExpected === "string") return wireExpected
      return null
    case "exists":
      return undefined
    case "exact":
    case "range":
    case "oneOf":
      return wireExpected
  }
}

/**
 * Render a DesignRule.expected value as a human-readable string for
 * reporting (Markdown / Coding Agent). RegExp values serialize to the
 * JS-literal form `"/source/flags"` so `JSON.stringify` does not
 * collapse them to "{}". Range objects render as `{min: N, max: N}`;
 * arrays render as `[a, b, c]`; primitives via `String(...)`.
 */
export function serializeExpectedForReport(expected: unknown): string {
  if (expected instanceof RegExp) {
    return `/${expected.source}/${expected.flags}`
  }
  if (typeof expected === "string") return JSON.stringify(expected)
  if (typeof expected === "number") return String(expected)
  if (Array.isArray(expected)) {
    return `[${expected.map(serializeExpectedForReport).join(", ")}]`
  }
  if (typeof expected === "object" && expected !== null) {
    const obj = expected as Record<string, unknown>
    if (typeof obj["min"] === "number" && typeof obj["max"] === "number") {
      return `{min: ${obj["min"]}, max: ${obj["max"]}}`
    }
    return JSON.stringify(expected)
  }
  return String(expected)
}

export function ruleToWire(rule: DesignRule): WireRule {
  const wire: WireRule = {
    id: rule.id,
    category: rule.category,
    property: rule.property,
    selector: rule.selector,
    operator: rule.operator,
    expected: serializeExpected(rule.expected),
    severity: rule.severity,
    description: rule.description,
  };
  if (rule.tolerance !== undefined) wire.tolerance = rule.tolerance;
  return wire;
}

export function wireToRule(wire: WireRule): DesignRule {
  const rule: DesignRule = {
    id: wire.id,
    category: wire.category,
    property: wire.property,
    selector: wire.selector,
    operator: wire.operator,
    expected: deserializeExpected(wire.operator, wire.expected),
    severity: wire.severity,
    description: wire.description,
  };
  if (wire.tolerance !== undefined) rule.tolerance = wire.tolerance;
  return rule;
}
