import { describe, expect, test } from "bun:test"

// ** import lib
import {
  BRIDGE_CHANNEL,
  DEFAULT_REQUEST_TIMEOUT_MS,
  MAX_ELEMENT_IDS_PER_REQUEST,
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
  fallbackSourceContext,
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
})
