export type SourceStatus =
  | "resolved"
  | "partial"
  | "unavailable"
  | "error"

export interface SourceContext {
  status: SourceStatus
  framework?: "react"
  componentName?: string | null
  filePath?: string | null
  lineNumber?: number | null
  columnNumber?: number | null
  componentStack?: string[]
  errorMessage?: string
}
