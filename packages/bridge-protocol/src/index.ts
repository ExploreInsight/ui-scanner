// ** import types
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

// ─── Channel + message types ──────────────────────────────────────

export const BRIDGE_CHANNEL = "UI_SCANNER" as const

export const SOURCE_MAPPING_REQUEST = "SOURCE_MAPPING_REQUEST" as const
export const SOURCE_MAPPING_RESPONSE = "SOURCE_MAPPING_RESPONSE" as const

export interface SourceMappingRequest {
  channel: typeof BRIDGE_CHANNEL
  type: typeof SOURCE_MAPPING_REQUEST
  requestId: string
  elementIds: string[]
}

export interface SourceMappingResponse {
  channel: typeof BRIDGE_CHANNEL
  type: typeof SOURCE_MAPPING_RESPONSE
  requestId: string
  mappings: Array<{
    elementId: string
    source: SourceContext
  }>
}

// ─── Limits ──────────────────────────────────────────────────────────

export const MAX_ELEMENT_IDS_PER_REQUEST = 100
export const DEFAULT_REQUEST_TIMEOUT_MS = 2000

// ─── Validators ──────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export function isSourceMappingRequest(
  value: unknown,
): value is SourceMappingRequest {
  if (!isRecord(value)) return false
  if (value.channel !== BRIDGE_CHANNEL) return false
  if (value.type !== SOURCE_MAPPING_REQUEST) return false
  if (typeof value.requestId !== "string") return false
  if (!Array.isArray(value.elementIds)) return false
  if (!value.elementIds.every((id) => typeof id === "string")) return false
  return true
}

export function isSourceMappingResponse(
  value: unknown,
  expectedRequestId: string,
): value is SourceMappingResponse {
  if (!isRecord(value)) return false
  if (value.channel !== BRIDGE_CHANNEL) return false
  if (value.type !== SOURCE_MAPPING_RESPONSE) return false
  if (value.requestId !== expectedRequestId) return false
  if (!Array.isArray(value.mappings)) return false
  return true
}

// ─── Default fallback ───────────────────────────────────────────────

export function fallbackSourceContext(): SourceContext {
  return { status: "unavailable" }
}
