// ** import types
import type {
  SourceContext,
  SourceMappingRequest,
  SourceMappingResponse,
} from "@ui-scanner/bridge-protocol"
import {
  BRIDGE_CHANNEL,
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
  fallbackSourceContext,
  isSourceMappingRequest,
} from "@ui-scanner/bridge-protocol"

// ** import lib
import { getSourceContext } from "./react-grab-mapper"

const SCAN_ID_SELECTOR_PREFIX = "[data-ui-audit-scan-id="

function queryByScanId(id: string): Element | null {
  return document.querySelector(`${SCAN_ID_SELECTOR_PREFIX}"${id}"]`)
}

async function handleRequest(req: SourceMappingRequest): Promise<void> {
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

export function startMessageListener(): () => void {
  const handler = (event: MessageEvent): void => {
    if (!isSourceMappingRequest(event.data)) return
    void handleRequest(event.data)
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

export { SOURCE_MAPPING_REQUEST, SOURCE_MAPPING_RESPONSE }
