export { evaluateRules } from "./evaluate-rules"
export { DEFAULT_RULES } from "./default-rules"
export { migrateRule, migrateRules, RULE_SCHEMA_VERSION } from "./migrate-rule"
export {
  getComparator,
  isRuleOperator,
  RULE_OPERATORS,
} from "./comparator-registry"
export type { ComparisonResult, Comparator } from "./comparator-registry"
export {
  expandSpacingShorthand,
  normalizeColor,
  normalizeFontWeight,
  normalizeProperty,
  parsePx,
  readProperty,
  trimValue,
} from "./normalize"
export type { SpacingSides } from "./normalize"
export type {
  DesignRule,
  DriftReport,
  DriftResult,
  ElementIdentity,
  ElementStyles,
  RuleCategory,
  RuleOperator,
  RuleSeverity,
} from "./types"
