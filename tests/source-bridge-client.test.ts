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

  test("batches large element lists into chunks", async () => {
    const client = new SourceBridgeClient({ maxIdsPerRequest: 2 })
    const promise = client.requestSources(["a", "b", "c", "d", "e"])
    await readyBridge()

    let reqs = posted.filter(
      (m) => m["type"] === SOURCE_MAPPING_REQUEST,
    )
    expect(reqs).toHaveLength(1)
    expect(reqs[0]!["elementIds"]).toEqual(["a", "b"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: reqs[0]!["requestId"] as string,
      mappings: [
        { elementId: "a", source: { status: "unavailable" } },
        { elementId: "b", source: { status: "unavailable" } },
      ],
    })
    await Promise.resolve()
    await Promise.resolve()

    reqs = posted.filter((m) => m["type"] === SOURCE_MAPPING_REQUEST)
    expect(reqs).toHaveLength(2)
    expect(reqs[1]!["elementIds"]).toEqual(["c", "d"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: reqs[1]!["requestId"] as string,
      mappings: [
        { elementId: "c", source: { status: "unavailable" } },
        { elementId: "d", source: { status: "unavailable" } },
      ],
    })
    await Promise.resolve()
    await Promise.resolve()

    reqs = posted.filter((m) => m["type"] === SOURCE_MAPPING_REQUEST)
    expect(reqs[2]!["elementIds"]).toEqual(["e"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: reqs[2]!["requestId"] as string,
      mappings: [
        { elementId: "e", source: { status: "unavailable" } },
      ],
    })

    const result = await promise
    expect(result.bridgeStatus).toBe("ok")
    expect(result.sources.size).toBe(5)
  })

  test("per-batch timeout fills unavailable", async () => {
    const client = new SourceBridgeClient({ timeoutMs: 30, handshakeTimeoutMs: 50 })
    const promise = client.requestSources(["a", "b"])
    await readyBridge()
    // Skip the source mapping response; let per-batch timeout fire.
    const result = await promise
    expect(result.bridgeStatus).toBe("timeout")
    expect(result.sources.get("a")).toEqual({ status: "unavailable" })
    expect(result.sources.get("b")).toEqual({ status: "unavailable" })
  })

  test("ignores responses for different requestId", async () => {
    const client = new SourceBridgeClient({ timeoutMs: 30, handshakeTimeoutMs: 50 })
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
