// ** import types
import type { DesignRule, RuleCategory } from "../rules/types"

export interface ExtractedStyles {
  selector: string;
  elements: ElementStyles[];
}

export interface ElementStyles {
  tag: string;
  className: string;
  styles: Record<string, string>;
  index: number;
}

// ─── Wire format ──────────────────────────────────────────────────────
// chrome.tabs.sendMessage uses the structured clone algorithm, which
// drops RegExp instances. To preserve V1 behaviour (default rules with
// expected: /regex/) the popup serializes expected as WireRegex and the
// content script rebuilds the RegExp before evaluation.

export interface WireRegex {
  __regex: true;
  source: string;
  flags: string;
}

export type WireExpected = string | WireRegex;

export interface WireRule {
  id: string;
  category: RuleCategory;
  property: string;
  selector: string;
  expected: WireExpected;
  tolerance?: number;
  severity: DesignRule["severity"];
  description: string;
}

export type ScanPageRequest = {
  type: "SCAN_PAGE";
  rules: WireRule[];
};

export type ScanPageResponse = {
  report: import("../rules/types").DriftReport;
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

export function serializeExpected(expected: string | RegExp): WireExpected {
  if (expected instanceof RegExp) {
    return { __regex: true, source: expected.source, flags: expected.flags };
  }
  return expected;
}

export function deserializeExpected(expected: WireExpected): string | RegExp {
  if (isWireRegex(expected)) {
    return new RegExp(expected.source, expected.flags);
  }
  return expected;
}

export function ruleToWire(rule: DesignRule): WireRule {
  const wire: WireRule = {
    id: rule.id,
    category: rule.category,
    property: rule.property,
    selector: rule.selector,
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
    expected: deserializeExpected(wire.expected),
    severity: wire.severity,
    description: wire.description,
  };
  if (wire.tolerance !== undefined) rule.tolerance = wire.tolerance;
  return rule;
}
