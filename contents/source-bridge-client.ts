// ** import types
import type {
  SourceContext,
  SourceMappingRequest,
  SourceMappingResponse,
  BridgeReady,
} from "@ui-scanner/bridge-protocol"
import {
  BRIDGE_CHANNEL,
  BRIDGE_HELLO,
  BRIDGE_PROTOCOL_VERSION,
  DEFAULT_HANDSHAKE_TIMEOUT_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
  MAX_ELEMENT_IDS_PER_REQUEST,
  SOURCE_MAPPING_REQUEST,
  fallbackSourceContext,
  isBridgeReady,
  isSourceMappingResponse,
} from "@ui-scanner/bridge-protocol"

export interface SourceBridgeClientOptions {
  /** Per-batch timeout. Bounded global timeout is handled by handshake. */
  timeoutMs?: number
  /** Handshake timeout — fast fail if the page didn't announce BRIDGE_READY. */
  handshakeTimeoutMs?: number
  maxIdsPerRequest?: number
}

export type BridgeStatus = "ok" | "unavailable" | "timeout"

export interface SourceBridgeResult {
  sources: Map<string, SourceContext>
  timedOut: boolean
  bridgeStatus: BridgeStatus
  /** True if the bridge responded within the handshake window. */
  handshakeOk: boolean
}

interface ResolvedBridge {
  ready: true
}

interface UnresolvedBridge {
  ready: false
  reason: BridgeStatus
}

type HandshakeResult = ResolvedBridge | UnresolvedBridge

export class SourceBridgeClient {
  private nextRequestId = 0
  private readonly perBatchTimeoutMs: number
  private readonly handshakeTimeoutMs: number
  private readonly maxIdsPerRequest: number

  constructor(options: SourceBridgeClientOptions = {}) {
    this.perBatchTimeoutMs =
      options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
    this.handshakeTimeoutMs =
      options.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS
    this.maxIdsPerRequest =
      options.maxIdsPerRequest ?? MAX_ELEMENT_IDS_PER_REQUEST
  }

  /**
   * One-shot bridge interaction. Handshakes first, then batches source
   * requests. A missing or late bridge returns bridgeStatus="unavailable"
   * within `handshakeTimeoutMs`, never `perBatchTimeoutMs * batchCount`.
   */
  async requestSources(elementIds: string[]): Promise<SourceBridgeResult> {
    if (elementIds.length === 0) {
      return {
        sources: new Map(),
        timedOut: false,
        bridgeStatus: "ok",
        handshakeOk: true,
      }
    }

    const handshake = await this.handshake()
    if (!handshake.ready) {
      return {
        sources: this.unavailableForAll(elementIds),
        timedOut: handshake.reason === "timeout",
        bridgeStatus: handshake.reason,
        handshakeOk: false,
      }
    }

    const uniqueIds = Array.from(new Set(elementIds))
    const batches: string[][] = []
    for (let i = 0; i < uniqueIds.length; i += this.maxIdsPerRequest) {
      batches.push(uniqueIds.slice(i, i + this.maxIdsPerRequest))
    }

    const sources = new Map<string, SourceContext>()
    let timedOut = false

    for (const batch of batches) {
      const batchResult = await this.requestBatch(batch)
      for (const [id, source] of batchResult.sources) {
        sources.set(id, source)
      }
      if (batchResult.timedOut) timedOut = true
    }

    return {
      sources,
      timedOut,
      bridgeStatus: timedOut ? "timeout" : "ok",
      handshakeOk: true,
    }
  }

  private handshake(): Promise<HandshakeResult> {
    return new Promise((resolve) => {
      let settled = false
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        window.removeEventListener("message", handler)
        resolve({ ready: false, reason: "unavailable" })
      }, this.handshakeTimeoutMs)

      const handler = (event: MessageEvent): void => {
        if (settled) return
        if (!isBridgeReady(event.data)) return
        settled = true
        window.removeEventListener("message", handler)
        clearTimeout(timer)
        resolve({ ready: true })
      }

      window.addEventListener("message", handler)
      window.postMessage(
        { channel: BRIDGE_CHANNEL, type: BRIDGE_HELLO },
        "*",
      )
    })
  }

  private requestBatch(
    elementIds: string[],
  ): Promise<{ sources: Map<string, SourceContext>; timedOut: boolean }> {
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
            sources.set(id, fallbackSourceContext())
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
          sources.set(id, fallbackSourceContext())
        }
        resolve({ sources, timedOut: true })
      }, this.perBatchTimeoutMs)

      window.addEventListener("message", handler)
      window.postMessage(request, "*")
    })
  }

  private unavailableForAll(
    elementIds: string[],
  ): Map<string, SourceContext> {
    const out = new Map<string, SourceContext>()
    for (const id of Array.from(new Set(elementIds))) {
      out.set(id, fallbackSourceContext())
    }
    return out
  }
}

export { BRIDGE_PROTOCOL_VERSION }
