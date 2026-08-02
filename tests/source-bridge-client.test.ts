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
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
} from "@ui-scanner/bridge-protocol"
import { SourceBridgeClient } from "../contents/source-bridge-client"

type PostedMessage = Record<string, unknown>
type Listener = (event: MessageEvent) => void

const posted: PostedMessage[] = []
const listeners = new Set<Listener>()

const originalWindow = globalThis.window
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

beforeEach(() => {
  posted.length = 0
  listeners.clear()
  ;(globalThis as unknown as { window: typeof mockedWindow }).window =
    mockedWindow
})

afterEach(() => {
  posted.length = 0
  listeners.clear()
  ;(globalThis as unknown as { window: typeof originalWindow }).window =
    originalWindow
})

describe("SourceBridgeClient", () => {
  test("posts a single batch for small element lists", async () => {
    const client = new SourceBridgeClient()
    const promise = client.requestSources(["a", "b", "c"])

    expect(posted).toHaveLength(1)
    const req = posted[0]!
    expect(req.channel).toBe(BRIDGE_CHANNEL)
    expect(req.type).toBe(SOURCE_MAPPING_REQUEST)
    expect(req.elementIds).toEqual(["a", "b", "c"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: req.requestId as string,
      mappings: [
        { elementId: "a", source: { status: "resolved", componentName: "A" } },
        { elementId: "b", source: { status: "resolved", componentName: "B" } },
        { elementId: "c", source: { status: "unavailable" } },
      ],
    })

    const result = await promise
    expect(result.timedOut).toBe(false)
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

    const req = posted[0]!
    expect(req.elementIds).toEqual(["a", "b"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: req.requestId as string,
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

    expect(posted).toHaveLength(1)
    expect(posted[0]!.elementIds).toEqual(["a", "b"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: posted[0]!.requestId as string,
      mappings: [
        { elementId: "a", source: { status: "unavailable" } },
        { elementId: "b", source: { status: "unavailable" } },
      ],
    })

    await Promise.resolve()
    await Promise.resolve()

    expect(posted).toHaveLength(2)
    expect(posted[1]!.elementIds).toEqual(["c", "d"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: posted[1]!.requestId as string,
      mappings: [
        { elementId: "c", source: { status: "unavailable" } },
        { elementId: "d", source: { status: "unavailable" } },
      ],
    })

    await Promise.resolve()
    await Promise.resolve()

    expect(posted).toHaveLength(3)
    expect(posted[2]!.elementIds).toEqual(["e"])

    dispatchResponse({
      channel: BRIDGE_CHANNEL,
      type: SOURCE_MAPPING_RESPONSE,
      requestId: posted[2]!.requestId as string,
      mappings: [
        { elementId: "e", source: { status: "unavailable" } },
      ],
    })

    const result = await promise
    expect(result.timedOut).toBe(false)
    expect(result.sources.size).toBe(5)
  })

  test("times out and fills unavailable for missing ids", async () => {
    const client = new SourceBridgeClient({ timeoutMs: 30 })
    const result = await client.requestSources(["a", "b"])
    expect(result.timedOut).toBe(true)
    expect(result.sources.get("a")).toEqual({ status: "unavailable" })
    expect(result.sources.get("b")).toEqual({ status: "unavailable" })
  })

  test("ignores responses for different requestId", async () => {
    const client = new SourceBridgeClient({ timeoutMs: 30 })
    const promise = client.requestSources(["a"])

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
    expect(result.timedOut).toBe(true)
    expect(result.sources.get("a")).toEqual({ status: "unavailable" })
  })

  test("returns empty result for empty input", async () => {
    const client = new SourceBridgeClient()
    const result = await client.requestSources([])
    expect(result.sources.size).toBe(0)
    expect(result.timedOut).toBe(false)
    expect(posted).toHaveLength(0)
  })
})
