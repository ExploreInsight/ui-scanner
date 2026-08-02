// ** import types
import type { SourceContext } from "@ui-scanner/bridge-protocol"

export type RuleCategory =
  | "typography"
  | "spacing"
  | "border-radius"
  | "colors"
  | "component"
  | "layout";

export type RuleOperator = "exact" | "regex" | "range" | "oneOf" | "exists";

export type RuleSeverity = "error" | "warning" | "info";

export interface DesignRule {
  id: string;
  category: RuleCategory;
  property: string;
  selector: string;
  operator: RuleOperator;
  expected: unknown;
  tolerance?: number;
  severity: RuleSeverity;
  description: string;
}

export interface ElementIdentity {
  scanId: string;
  tagName: string;
  cssPath: string | null;
  id: string | null;
  classNames: string[];
  textPreview: string | null;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface ElementStyles {
  tag: string;
  className: string;
  styles: Record<string, string>;
  index: number;
  identity: ElementIdentity | null;
}

export interface DriftReport {
  url: string;
  timestamp: number;
  results: DriftResult[];
}

export interface DriftResult {
  ruleId: string;
  passed: boolean;
  selector: string;
  property: string;
  expected: string;
  actual: string | null;
  severity: RuleSeverity;
  category: RuleCategory;
  description: string;
  element: ElementIdentity | null;
  source: SourceContext | null;
}
