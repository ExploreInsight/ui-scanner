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
  /** Per-batch timeout. */
  timeoutMs?: number
  /** Handshake timeout — fast fail if the page didn't announce BRIDGE_READY. */
  handshakeTimeoutMs?: number
  /**
   * Total time budget for the entire bridge round-trip after handshake.
   * Enforced globally: once it elapses, any pending batches resolve with
   * `unavailable` for their remaining ids. Already-resolved mappings
   * from earlier batches stay.
   */
  sourceBudgetMs?: number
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

/**
 * One-shot bridge interaction. Handshakes first, then dispatches all
 * source-mapping batches concurrently under a single global deadline.
 *
 * - Missing bridge (handshake times out) → `bridgeStatus="unavailable"`
 *   inside `handshakeTimeoutMs`. Fast.
 * - Ready bridge, all batches complete → `bridgeStatus="ok"`.
 * - Ready bridge, deadline fires before all batches complete →
 *   `bridgeStatus="timeout"`. Already-resolved mappings from finished
 *   batches are PRESERVED; only unresolved ids fall back to
 *   `fallbackSourceContext()`.
 */
export class SourceBridgeClient {
  private nextRequestId = 0
  private readonly perBatchTimeoutMs: number
  private readonly handshakeTimeoutMs: number
  private readonly sourceBudgetMs: number
  private readonly maxIdsPerRequest: number

  constructor(options: SourceBridgeClientOptions = {}) {
    this.perBatchTimeoutMs =
      options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
    this.handshakeTimeoutMs =
      options.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS
    this.sourceBudgetMs =
      options.sourceBudgetMs ?? Math.max(
        this.perBatchTimeoutMs * 5,
        this.perBatchTimeoutMs,
      )
    this.maxIdsPerRequest =
      options.maxIdsPerRequest ?? MAX_ELEMENT_IDS_PER_REQUEST
  }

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

    // Run every batch concurrently under one shared deadline.
    const settled = new Set<string>()
    const mergedSources = new Map<string, SourceContext>()
    let deadlineHit = false

    const deadlinePromise = new Promise<void>((resolve) =>
      setTimeout(() => {
        deadlineHit = true
        resolve()
      }, this.sourceBudgetMs),
    )

    const batchPromises = batches.map((batch) =>
      this.requestBatch(batch).then((result) => {
        if (deadlineHit) {
          // Late response after deadline — discard to preserve the
          // global-timeout semantic. Earlier batches' resolved
          // mappings stay untouched in mergedSources.
          return
        }
        for (const [id, source] of result.sources) {
          mergedSources.set(id, source)
          settled.add(id)
        }
      }),
    )

    await Promise.race([
      Promise.all(batchPromises).catch(() => undefined),
      deadlinePromise,
    ])

    // Anything not yet resolved at this point gets fallback. If the
    // deadline fired, the global status becomes "timeout". If every
    // batch settled first, status is "ok".
    const bridgeStatus: BridgeStatus = deadlineHit
      ? "timeout"
      : "ok"

    const sources: Map<string, SourceContext> =
      deadlineHit ? mergedSources : mergedSources

    for (const id of uniqueIds) {
      if (!sources.has(id)) {
        sources.set(id, fallbackSourceContext())
      }
    }

    return {
      sources,
      timedOut: deadlineHit,
      bridgeStatus,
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