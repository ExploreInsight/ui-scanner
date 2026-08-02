import { describe, expect, test } from "bun:test"

// ** import lib
import { compareOneOf } from "../rules/comparators/one-of"

describe("compareOneOf", () => {
  test("passes when actual is in expected list", () => {
    expect(compareOneOf("flex", ["flex", "block", "grid"]).passed).toBe(true)
  })

  test("fails when actual not in list", () => {
    expect(compareOneOf("inline", ["flex", "block", "grid"]).passed).toBe(false)
  })

  test("rejects null actual", () => {
    const r = compareOneOf(null, ["flex"])
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("missing")
  })

  test("rejects non-array expected", () => {
    const r = compareOneOf("flex", "flex" as unknown as string[])
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("string[]")
  })

  test("rejects array with non-string entries", () => {
    const r = compareOneOf("flex", [1, 2, 3] as unknown as string[])
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("string[]")
  })
})
