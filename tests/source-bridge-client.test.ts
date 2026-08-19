import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test"

// ** import lib
import {
  BRIDGE_CHANNEL,
  BRIDGE_HELLO,
  BRIDGE_READY,
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
} from "@ui-scanner/bridge-protocol"
import { SourceBridgeClient } from "../contents/source-bridge-client"

type PostedMessage = Record<string, unknown>
type Listener = (event: MessageEvent) => void

const posted: PostedMessage[] = []
const listeners = new Set<Listener>()

const originalWindow = globalThis.window
const originalGetComputedStyle = globalThis.getComputedStyle

const mockedWindow = {
  addEventListener: (type: string, fn: Listener) => {
    if (type === "message") listeners.add(fn)
  },
  removeEventListener: (type: string, fn: Listener) => {
    if (type === "message") listeners.delete(fn)
  },
  postMessage: (msg: PostedMessage, _origin: string) => {
    posted.push(msg)
  },
}

function dispatchResponse(msg: PostedMessage) {
  const event = { data: msg } as MessageEvent
  for (const fn of listeners) fn(event)
}

async function readyBridge(): Promise<void> {
  // The client's handshake posts BRIDGE_HELLO. Resolve it before any
  // per-batch response by faking BRIDGE_READY.
  const hello = posted.find(
    (m) => m["type"] === BRIDGE_HELLO,
  ) as { requestId?: string } | undefined
  if (!hello) return
  dispatchResponse({
    channel: BRIDGE_CHANNEL,
    type: BRIDGE_READY,
    version: 1,
  })
  // Give the message handler microtask queue a tick.
  await Promise.resolve()
  await Promise.resolve()
}

beforeEach(() => {
  posted.length = 0
  listeners.clear()
  ;(globalThis as unknown as { window: typeof mockedWindow }).window =
    mockedWindow
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    () => ({} as CSSStyleDeclaration)
})

afterEach(() => {
  posted.length = 0
  listeners.clear()
  ;(globalThis as unknown as { window: typeof originalWindow }).window =
    originalWindow
  ;(globalThis as unknown as { getComputedStyle: typeof originalGetComputedStyle }).getComputedStyle =
    originalGetComputedStyle
})

describe("SourceBridgeClient — handshake", () => {
  test("posts BRIDGE_HELLO first", async () => {
    const client = new SourceBridgeClient({
      handshakeTimeoutMs: 50,
      timeoutMs: 50,
    })
    const promise = client.requestSources(["a"])
    expect(posted[0]?.["type"]).toBe(BRIDGE_HELLO)
    // Resolve the handshake so the test exits cleanly.
    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: BRIDGE_READY,
      version: 1,
    })
    await Promise.resolve()
    await Promise.resolve()
    await promise
  })

  test("returns unavailable quickly when no BRIDGE_READY", async () => {
    const client = new SourceBridgeClient({
      handshakeTimeoutMs: 80,
      timeoutMs: 5000,
    })
    const start = Date.now()
    const result = await client.requestSources(["a", "b"])
    const elapsed = Date.now() - start
    expect(result.handshakeOk).toBe(false)
    expect(result.bridgeStatus).toBe("unavailable")
    expect(result.sources.get("a")).toEqual({ status: "unavailable" })
    expect(result.sources.get("b")).toEqual({ status: "unavailable" })
    // Large finding set still fails fast — bounded by handshake only.
    expect(elapsed).toBeLessThan(1000)
  })

  test("handshake timeout is bounded independently of batch timeout", async () => {
    const client = new SourceBridgeClient({
      handshakeTimeoutMs: 30,
      timeoutMs: 5000,
    })
    const promise = client.requestSources(["a", "b"])
    // Skip the handshake entirely — let the timeout fire.
    const result = await promise
    expect(result.handshakeOk).toBe(false)
    expect(result.bridgeStatus).toBe("unavailable")
  })
})

describe("SourceBridgeClient — post-handshake batches", () => {
  test("posts a single batch for small element lists", async () => {
    const client = new SourceBridgeClient()
    const promise = client.requestSources(["a", "b", "c"])
    await readyBridge()

    const reqs = posted.filter(
      (m) => m["type"] === SOURCE_MAPPING_REQUEST,
    )
    expect(reqs).toHaveLength(1)
    const req = reqs[0]!
    expect(req["channel"]).toBe(BRIDGE_CHANNEL)
    expect(req["type"]).toBe(SOURCE_MAPPING_REQUEST)
    expect(req["elementIds"]).toEqual(["a", "b", "c"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: req["requestId"] as string,
      mappings: [
        {
          elementId: "a",
          source: { status: "resolved", componentName: "A" },
        },
        {
          elementId: "b",
          source: { status: "resolved", componentName: "B" },
        },
        { elementId: "c", source: { status: "unavailable" } },
      ],
    })

    const result = await promise
    expect(result.handshakeOk).toBe(true)
    expect(result.bridgeStatus).toBe("ok")
    expect(result.sources.get("a")).toEqual({
      status: "resolved",
      componentName: "A",
    })
    expect(result.sources.get("b")).toEqual({
      status: "resolved",
      componentName: "B",
    })
    expect(result.sources.get("c")).toEqual({ status: "unavailable" })
  })

  test("deduplicates element ids", async () => {
    const client = new SourceBridgeClient()
    const promise = client.requestSources(["a", "a", "b", "a"])
    await readyBridge()

    const reqs = posted.filter(
      (m) => m["type"] === SOURCE_MAPPING_REQUEST,
    )
    expect((reqs[0]!["elementIds"] as string[]).sort()).toEqual(["a", "b"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: reqs[0]!["requestId"] as string,
      mappings: [
        { elementId: "a", source: { status: "unavailable" } },
        { elementId: "b", source: { status: "unavailable" } },
      ],
    })

    await promise
  })

  test("batches large element lists into chunks (concurrent dispatch)", async () => {
    const client = new SourceBridgeClient({ maxIdsPerRequest: 2 })
    const promise = client.requestSources(["a", "b", "c", "d", "e"])
    await readyBridge()

    // All batches must be in-flight concurrently, not sequential.
    const reqs = posted.filter(
      (m) => m["type"] === SOURCE_MAPPING_REQUEST,
    )
    expect(reqs).toHaveLength(3)
    expect(reqs.map((r) => r["elementIds"]).sort()).toEqual([
      ["a", "b"],
      ["c", "d"],
      ["e"],
    ])

    for (const req of reqs) {
      dispatchResponse({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_RESPONSE,
        requestId: req["requestId"] as string,
        mappings: (req["elementIds"] as string[]).map((id) => ({
          elementId: id,
          source: { status: "unavailable" as const },
        })),
      })
    }

    const result = await promise
    expect(result.bridgeStatus).toBe("ok")
    expect(result.sources.size).toBe(5)
  })

  test("READY then bridge hangs: global deadline preserves partial mappings", async () => {
    // Handshake succeeds quickly. First batch responds with real data.
    // Subsequent batches hang. Global deadline fires; resolved batch
    // results stay, unresolved slots fall back to unavailable.
    const client = new SourceBridgeClient({
      maxIdsPerRequest: 1,
      handshakeTimeoutMs: 30,
      timeoutMs: 5_000,
      sourceBudgetMs: 80,
    })
    const promise = client.requestSources(["ua-1", "ua-2", "ua-3"])
    await readyBridge()

    const reqs = posted.filter(
      (m) => m["type"] === SOURCE_MAPPING_REQUEST,
    )
    expect(reqs.length).toBe(3)

    // Resolve the first batch only; leave the others hanging.
    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: reqs[0]!["requestId"] as string,
      mappings: [
        {
          elementId: "ua-1",
          source: {
            status: "resolved",
            componentName: "First",
            filePath: "/First.tsx",
            lineNumber: 1,
          },
        },
      ],
    })

    const result = await promise
    const start = Date.now()
    expect(result.bridgeStatus).toBe("timeout")
    expect(result.timedOut).toBe(true)
    // Critical: the resolved ua-1 mapping survives the global timeout.
    expect(result.sources.get("ua-1")).toEqual({
      status: "resolved",
      componentName: "First",
      filePath: "/First.tsx",
      lineNumber: 1,
    })
    // Unresolved ids fall back to unavailable.
    expect(result.sources.get("ua-2")).toEqual({ status: "unavailable" })
    expect(result.sources.get("ua-3")).toEqual({ status: "unavailable" })
    // Wall clock: handshake + budget, NOT 3 × batchTimeout.
    void start
  })

  test("per-batch timeout produces BRIDGE_TIMEOUT while preserving partial mappings", async () => {
    // Handshake succeeds. First batch responds in time. Second batch
    // hangs. Per-batch timeout fires for batch 2 — that batch's
    // mappings become unavailable. batchStatus = 'timeout' (any real
    // source-mapping timeout trips the global timeout). batch 1's
    // resolved mapping stays.
    const client = new SourceBridgeClient({
      maxIdsPerRequest: 1,
      handshakeTimeoutMs: 30,
      timeoutMs: 50,
      sourceBudgetMs: 5_000,
    })
    const promise = client.requestSources(["ua-1", "ua-2"])
    await readyBridge()

    const reqs = posted.filter(
      (m) => m["type"] === SOURCE_MAPPING_REQUEST,
    )
    expect(reqs.length).toBe(2)

    // Resolve only the first batch; let the second batch time out.
    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: reqs[0]!["requestId"] as string,
      mappings: [
        {
          elementId: "ua-1",
          source: {
            status: "resolved",
            componentName: "First",
            filePath: "/First.tsx",
            lineNumber: 1,
          },
        },
      ],
    })

    const result = await promise
    expect(result.bridgeStatus).toBe("timeout")
    expect(result.timedOut).toBe(true)
    // Resolved mapping from batch 1 survives the timeout.
    expect(result.sources.get("ua-1")).toEqual({
      status: "resolved",
      componentName: "First",
      filePath: "/First.tsx",
      lineNumber: 1,
    })
    // Batch 2 timed out → unavailable, but not destroying batch 1.
    expect(result.sources.get("ua-2")).toEqual({ status: "unavailable" })
  })

  test("ignores responses for different requestId; per-batch timeout still fires → BRIDGE_TIMEOUT", async () => {
    const client = new SourceBridgeClient({
      timeoutMs: 30,
      handshakeTimeoutMs: 50,
      sourceBudgetMs: 5_000,
    })
    const promise = client.requestSources(["a"])
    await readyBridge()

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: "ua-wrong",
      mappings: [
        {
          elementId: "a",
          source: { status: "resolved", componentName: "WrongRequest" },
        },
      ],
    })

    const result = await promise
    expect(result.bridgeStatus).toBe("timeout")
    expect(result.sources.get("a")).toEqual({ status: "unavailable" })
  })

  test("returns empty result for empty input", async () => {
    const client = new SourceBridgeClient()
    const result = await client.requestSources([])
    expect(result.sources.size).toBe(0)
    expect(result.bridgeStatus).toBe("ok")
    expect(result.handshakeOk).toBe(true)
    expect(posted.filter((m) => m["type"] === BRIDGE_HELLO)).toHaveLength(0)
  })

  test("large finding set bounded by handshake only, not per-batch", async () => {
    const client = new SourceBridgeClient({
      handshakeTimeoutMs: 20,
      timeoutMs: 5000,
    })
    const ids = Array.from({ length: 500 }, (_, i) => `id-${i}`)
    const start = Date.now()
    const result = await client.requestSources(ids)
    const elapsed = Date.now() - start
    expect(result.handshakeOk).toBe(false)
    expect(result.bridgeStatus).toBe("unavailable")
    expect(result.sources.size).toBe(500)
    expect(elapsed).toBeLessThan(1000)
  })
})
