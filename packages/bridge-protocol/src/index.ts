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

/** Extension → page handshake. Asks if a bridge is listening. */
export const BRIDGE_HELLO = "BRIDGE_HELLO" as const
/** Page → extension handshake answer. Page announces it can serve. */
export const BRIDGE_READY = "BRIDGE_READY" as const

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

export interface BridgeHello {
  channel: typeof BRIDGE_CHANNEL
  type: typeof BRIDGE_HELLO
}

export interface BridgeReady {
  channel: typeof BRIDGE_CHANNEL
  type: typeof BRIDGE_READY
  version: number
}

// ─── Limits ──────────────────────────────────────────────────────────
//
// Per-batch timeout applies to one source-mapping batch.
// Global handshake timeout applies to the entire bridge handshake:
// if no BRIDGE_READY arrives within this window, the bridge is treated
// as unavailable for the whole scan.

export const MAX_ELEMENT_IDS_PER_REQUEST = 100
export const DEFAULT_REQUEST_TIMEOUT_MS = 2000
export const DEFAULT_HANDSHAKE_TIMEOUT_MS = 150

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

export function isBridgeHello(value: unknown): value is BridgeHello {
  return (
    isRecord(value) &&
    value.channel === BRIDGE_CHANNEL &&
    value.type === BRIDGE_HELLO
  )
}

export function isBridgeReady(value: unknown): value is BridgeReady {
  return (
    isRecord(value) &&
    value.channel === BRIDGE_CHANNEL &&
    value.type === BRIDGE_READY &&
    typeof value.version === "number"
  )
}

// ─── Default fallback ───────────────────────────────────────────────

export function fallbackSourceContext(): SourceContext {
  return { status: "unavailable" }
}

export const BRIDGE_PROTOCOL_VERSION = 1
