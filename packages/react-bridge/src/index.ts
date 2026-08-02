// ** import types
import type { SourceContext } from "./types"

// ** import lib
import { getSourceContext } from "./react-grab-mapper"

// Reserved for V2.5 — full postMessage listener that handles
// SOURCE_MAPPING_REQUEST messages from the extension's content script.
// For V2.4 the spike only needs the adapter (getSourceContext) to be
// provably correct against react-grab/primitives.

export interface BridgeMessageEnvelope {
  channel: string
  type: string
  requestId?: string
}

export const BRIDGE_CHANNEL = "UI_SCANNER"
export const SOURCE_MAPPING_REQUEST = "SOURCE_MAPPING_REQUEST"
export const SOURCE_MAPPING_RESPONSE = "SOURCE_MAPPING_RESPONSE"

export interface SourceMappingRequest extends BridgeMessageEnvelope {
  type: typeof SOURCE_MAPPING_REQUEST
  requestId: string
  elementIds: string[]
}

export interface SourceMappingResponseMappable {
  elementId: string
  source: SourceContext
}

export interface SourceMappingResponse extends BridgeMessageEnvelope {
  type: typeof SOURCE_MAPPING_RESPONSE
  requestId: string
  mappings: SourceMappingResponseMappable[]
}

export type { SourceContext, SourceStatus } from "./types"
export { getSourceContext, isElementInReactTree } from "./react-grab-mapper"
