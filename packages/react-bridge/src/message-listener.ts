// ** import types
import type {
  BridgeReady,
  SourceContext,
  SourceMappingRequest,
  SourceMappingResponse,
} from "@ui-scanner/bridge-protocol"
import {
  BRIDGE_CHANNEL,
  BRIDGE_HELLO,
  BRIDGE_READY,
  BRIDGE_PROTOCOL_VERSION,
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
  fallbackSourceContext,
  isBridgeHello,
  isSourceMappingRequest,
} from "@ui-scanner/bridge-protocol"

// ** import lib
import { getSourceContext } from "./react-grab-mapper"

const SCAN_ID_SELECTOR_PREFIX = "[data-ui-audit-scan-id="
const SOURCE_LOOKUP_BUDGET_MS = 8000

function queryByScanId(id: string): Element | null {
  return document.querySelector(`${SCAN_ID_SELECTOR_PREFIX}"${id}"]`)
}

async function handleRequest(req: SourceMappingRequest): Promise<void> {
  // Resolve each scan-id sequentially. Heavy fail mode: if the page
  // never gets a response because the extension clears attributes
  // before we look up, we still return a SourceMappingResponse with
  // every mapping = unavailable.
  const mappings: SourceMappingResponse["mappings"] = []
  for (const id of req.elementIds) {
    const el = queryByScanId(id)
    const source: SourceContext = el
      ? await getSourceContext(el)
      : fallbackSourceContext()
    mappings.push({ elementId: id, source })
  }

  const response: SourceMappingResponse = {
    channel: BRIDGE_CHANNEL,
    type: SOURCE_MAPPING_RESPONSE,
    requestId: req.requestId,
    mappings,
  }

  window.postMessage(response, "*")
}

function announceReady(): void {
  const ready: BridgeReady = {
    channel: BRIDGE_CHANNEL,
    type: BRIDGE_READY,
    version: BRIDGE_PROTOCOL_VERSION,
  }
  // Announce on every page-loaded fire so that an extension that
  // mounts late still sees the bridge. Cheap because there is no
  // listener until the extension sends BRIDGE_HELLO first.
  window.postMessage(ready, "*")
}

function startMessageListener(): () => void {
  const handler = (event: MessageEvent): void => {
    if (isBridgeHello(event.data)) {
      announceReady()
      return
    }
    if (isSourceMappingRequest(event.data)) {
      void handleRequest(event.data)
      return
    }
  }
  window.addEventListener("message", handler)
  return () => window.removeEventListener("message", handler)
}

let autoStarted = false

export function ensureMessageListenerStarted(): void {
  if (autoStarted) return
  autoStarted = true
  startMessageListener()
}

if (typeof window !== "undefined") {
  ensureMessageListenerStarted()
}

// Lookup budget — kept for future per-element timeout. Currently unused
// at the batch level because the extension bounds its own batch timeout.
export const SOURCE_LOOKUP_TIMEOUT_MS = SOURCE_LOOKUP_BUDGET_MS

export {
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
  BRIDGE_HELLO,
  BRIDGE_READY,
  BRIDGE_PROTOCOL_VERSION,
}
