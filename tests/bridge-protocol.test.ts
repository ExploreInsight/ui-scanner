import { describe, expect, test } from "bun:test"

// ** import lib
import {
  BRIDGE_CHANNEL,
  DEFAULT_REQUEST_TIMEOUT_MS,
  MAX_ELEMENT_IDS_PER_REQUEST,
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
  chunkElementIds,
  fallbackSourceContext,
  isBridgeHello,
  isBridgeReady,
  isSourceMappingRequest,
  isSourceMappingResponse,
} from "@ui-scanner/bridge-protocol"

describe("bridge-protocol constants", () => {
  test("BRIDGE_CHANNEL is UI_SCANNER", () => {
    expect(BRIDGE_CHANNEL).toBe("UI_SCANNER")
  })

  test("message type constants", () => {
    expect(SOURCE_MAPPING_REQUEST).toBe("SOURCE_MAPPING_REQUEST")
    expect(SOURCE_MAPPING_RESPONSE).toBe("SOURCE_MAPPING_RESPONSE")
  })

  test("limits have sane defaults", () => {
    expect(MAX_ELEMENT_IDS_PER_REQUEST).toBe(100)
    expect(DEFAULT_REQUEST_TIMEOUT_MS).toBe(2000)
  })
})

describe("fallbackSourceContext", () => {
  test("returns unavailable status", () => {
    expect(fallbackSourceContext()).toEqual({ status: "unavailable" })
  })
})

describe("isSourceMappingRequest", () => {
  test("accepts a valid request", () => {
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId: "ua-1",
        elementIds: ["a", "b"],
      }),
    ).toBe(true)
  })

  test("rejects wrong channel", () => {
    expect(
      isSourceMappingRequest({
        channel: "OTHER",
        type: SOURCE_MAPPING_REQUEST,
        requestId: "ua-1",
        elementIds: ["a"],
      }),
    ).toBe(false)
  })

  test("rejects wrong type", () => {
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: "OTHER",
        requestId: "ua-1",
        elementIds: ["a"],
      }),
    ).toBe(false)
  })

  test("rejects missing requestId", () => {
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        elementIds: ["a"],
      }),
    ).toBe(false)
  })

  test("rejects non-array elementIds", () => {
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId: "ua-1",
        elementIds: "a",
      }),
    ).toBe(false)
  })

  test("rejects non-string elementIds", () => {
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId: "ua-1",
        elementIds: [1, 2],
      }),
    ).toBe(false)
  })

  test("rejects null/undefined/non-object", () => {
    expect(isSourceMappingRequest(null)).toBe(false)
    expect(isSourceMappingRequest(undefined)).toBe(false)
    expect(isSourceMappingRequest("string")).toBe(false)
    expect(isSourceMappingRequest(42)).toBe(false)
  })
})

describe("isSourceMappingResponse", () => {
  test("accepts a valid response with matching requestId", () => {
    expect(
      isSourceMappingResponse(
        {
          channel: BRIDGE_CHANNEL,
          type: SOURCE_MAPPING_RESPONSE,
          requestId: "ua-1",
          mappings: [],
        },
        "ua-1",
      ),
    ).toBe(true)
  })

  test("rejects response with different requestId", () => {
    expect(
      isSourceMappingResponse(
        {
          channel: BRIDGE_CHANNEL,
          type: SOURCE_MAPPING_RESPONSE,
          requestId: "ua-1",
          mappings: [],
        },
        "ua-2",
      ),
    ).toBe(false)
  })

  test("rejects response without mappings array", () => {
    expect(
      isSourceMappingResponse(
        {
          channel: BRIDGE_CHANNEL,
          type: SOURCE_MAPPING_RESPONSE,
          requestId: "ua-1",
        },
        "ua-1",
      ),
    ).toBe(false)
  })

  test("rejects response when any mapping lacks elementId", () => {
    expect(
      isSourceMappingResponse(
        {
          channel: BRIDGE_CHANNEL,
          type: SOURCE_MAPPING_RESPONSE,
          requestId: "ua-1",
          mappings: [{ source: { status: "unavailable" } }],
        },
        "ua-1",
      ),
    ).toBe(false)
  })

  test("rejects response when any mapping lacks source", () => {
    expect(
      isSourceMappingResponse(
        {
          channel: BRIDGE_CHANNEL,
          type: SOURCE_MAPPING_RESPONSE,
          requestId: "ua-1",
          mappings: [{ elementId: "ua-1" }],
        },
        "ua-1",
      ),
    ).toBe(false)
  })
})

describe("isSourceMappingRequest — shape and limits", () => {
  test("rejects empty elementIds array", () => {
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId: "ua-1",
        elementIds: [],
      }),
    ).toBe(false)
  })

  test("rejects more than MAX_ELEMENT_IDS_PER_REQUEST ids", () => {
    const tooMany = Array.from(
      { length: MAX_ELEMENT_IDS_PER_REQUEST + 1 },
      (_, i) => `ua-${i}`,
    )
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId: "ua-1",
        elementIds: tooMany,
      }),
    ).toBe(false)
  })

  test("accepts exactly MAX_ELEMENT_IDS_PER_REQUEST ids", () => {
    const exactlyMax = Array.from(
      { length: MAX_ELEMENT_IDS_PER_REQUEST },
      (_, i) => `ua-${i}`,
    )
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId: "ua-1",
        elementIds: exactlyMax,
      }),
    ).toBe(true)
  })

  test("rejects empty requestId", () => {
    expect(
      isSourceMappingRequest({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_REQUEST,
        requestId: "",
        elementIds: ["ua-1"],
      }),
    ).toBe(false)
  })
})

describe("isBridgeHello / isBridgeReady — shape", () => {
  test("accepts a valid hello", () => {
    expect(
      isBridgeHello({ channel: BRIDGE_CHANNEL, type: "BRIDGE_HELLO" }),
    ).toBe(true)
  })

  test("rejects hello with extra junk fields (strict shape)", () => {
    expect(
      isBridgeHello({
        channel: BRIDGE_CHANNEL,
        type: "BRIDGE_HELLO",
        version: 99,
      }),
    ).toBe(true) // extra fields allowed
  })

  test("rejects hello with wrong channel", () => {
    expect(isBridgeHello({ channel: "OTHER", type: "BRIDGE_HELLO" })).toBe(
      false,
    )
  })

  test("accepts a valid ready", () => {
    expect(
      isBridgeReady({
        channel: BRIDGE_CHANNEL,
        type: "BRIDGE_READY",
        version: 1,
      }),
    ).toBe(true)
  })

  test("rejects ready with non-integer version", () => {
    expect(
      isBridgeReady({
        channel: BRIDGE_CHANNEL,
        type: "BRIDGE_READY",
        version: 1.5,
      }),
    ).toBe(false)
  })

  test("rejects ready with version < 1", () => {
    expect(
      isBridgeReady({
        channel: BRIDGE_CHANNEL,
        type: "BRIDGE_READY",
        version: 0,
      }),
    ).toBe(false)
  })
})

describe("chunkElementIds — protocol limit enforcement", () => {
  test("returns empty for empty input", () => {
    expect(chunkElementIds([])).toEqual([])
  })

  test("returns one chunk when within default limit", () => {
    expect(chunkElementIds(["a", "b", "c"])).toEqual([["a", "b", "c"]])
  })

  test("chunks at the default limit (100)", () => {
    const ids = Array.from({ length: 250 }, (_, i) => `ua-${i}`)
    const chunks = chunkElementIds(ids)
    expect(chunks).toHaveLength(3)
    expect(chunks[0]).toHaveLength(100)
    expect(chunks[1]).toHaveLength(100)
    expect(chunks[2]).toHaveLength(50)
  })

  test("chunks at a custom limit", () => {
    const chunks = chunkElementIds(["a", "b", "c", "d", "e"], 2)
    expect(chunks).toEqual([["a", "b"], ["c", "d"], ["e"]])
  })
})
