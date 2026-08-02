// ** import types
import type {
  SourceContext,
  SourceMappingRequest,
  SourceMappingResponse,
} from "@ui-scanner/bridge-protocol"
import {
  BRIDGE_CHANNEL,
  DEFAULT_REQUEST_TIMEOUT_MS,
  MAX_ELEMENT_IDS_PER_REQUEST,
  SOURCE_MAPPING_REQUEST,
  isSourceMappingResponse,
} from "@ui-scanner/bridge-protocol"

export interface SourceBridgeClientOptions {
  timeoutMs?: number
  maxIdsPerRequest?: number
}

export interface SourceBridgeResult {
  sources: Map<string, SourceContext>
  timedOut: boolean
}

export class SourceBridgeClient {
  private nextRequestId = 0
  private readonly timeoutMs: number
  private readonly maxIdsPerRequest: number

  constructor(options: SourceBridgeClientOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
    this.maxIdsPerRequest =
      options.maxIdsPerRequest ?? MAX_ELEMENT_IDS_PER_REQUEST
  }

  async requestSources(elementIds: string[]): Promise<SourceBridgeResult> {
    const sources = new Map<string, SourceContext>()
    if (elementIds.length === 0) return { sources, timedOut: false }

    const uniqueIds = Array.from(new Set(elementIds))
    const batches: string[][] = []
    for (let i = 0; i < uniqueIds.length; i += this.maxIdsPerRequest) {
      batches.push(uniqueIds.slice(i, i + this.maxIdsPerRequest))
    }

    let timedOut = false
    for (const batch of batches) {
      const result = await this.requestBatch(batch)
      for (const [id, source] of result.sources) {
        sources.set(id, source)
      }
      if (result.timedOut) timedOut = true
    }

    return { sources, timedOut }
  }

  private requestBatch(elementIds: string[]): Promise<SourceBridgeResult> {
    return new Promise((resolve) => {
      const requestId = `ua-req-${++this.nextRequestId}`
      const request: SourceMappingRequest = {
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId,
        elementIds,
      }

      let settled = false

      const handler = (event: MessageEvent): void => {
        if (settled) return
        if (!isSourceMappingResponse(event.data, requestId)) return
        settled = true
        window.removeEventListener("message", handler)
        clearTimeout(timer)
        const sources = new Map<string, SourceContext>()
        for (const mapping of (event.data as SourceMappingResponse).mappings) {
          sources.set(mapping.elementId, mapping.source)
        }
        for (const id of elementIds) {
          if (!sources.has(id)) {
            sources.set(id, { status: "unavailable" })
          }
        }
        resolve({ sources, timedOut: false })
      }

      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        window.removeEventListener("message", handler)
        const sources = new Map<string, SourceContext>()
        for (const id of elementIds) {
          sources.set(id, { status: "unavailable" })
        }
        resolve({ sources, timedOut: true })
      }, this.timeoutMs)

      window.addEventListener("message", handler)
      window.postMessage(request, "*")
    })
  }
}
