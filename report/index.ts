export { formatRaw } from "./format-raw"
export { formatMarkdown } from "./format-markdown"
export { formatPrompt } from "./format-prompt"
export { copyToClipboard } from "./clipboard"
export {
  countDuplicatesByRule,
  groupFailedFindings,
  summarizeSourceResolution,
} from "./group-findings"
export type {
  DuplicateCount,
  GroupBy,
  SourceGroup,
  SourceResolutionSummary,
} from "./group-findings"
export type { ReportContext, ReportFormatter, GroupedViolations } from "./types"
