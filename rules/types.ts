export type RuleCategory =
  | "typography"
  | "spacing"
  | "border-radius"
  | "colors"
  | "component";

export interface DesignRule {
  id: string;
  category: RuleCategory;
  property: string;
  selector: string;
  expected: string | RegExp;
  tolerance?: number;
  severity: "error" | "warning" | "info";
  description: string;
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
  severity: "error" | "warning" | "info";
  category: RuleCategory;
  description: string;
}
