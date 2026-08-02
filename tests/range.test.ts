import { describe, expect, test } from "bun:test"

// ** import lib
import { compareRange } from "../rules/comparators/range"

describe("compareRange", () => {
  test("passes when value within range (px)", () => {
    expect(compareRange("14px", { min: 12, max: 16 }).passed).toBe(true)
  })

  test("passes when value equals boundary", () => {
    expect(compareRange("12px", { min: 12, max: 16 }).passed).toBe(true)
    expect(compareRange("16px", { min: 12, max: 16 }).passed).toBe(true)
  })

  test("fails when value outside range", () => {
    expect(compareRange("20px", { min: 12, max: 16 }).passed).toBe(false)
    expect(compareRange("8px", { min: 12, max: 16 }).passed).toBe(false)
  })

  test("parses non-px numbers", () => {
    expect(compareRange("1.5", { min: 1, max: 2 }).passed).toBe(true)
  })

  test("rejects null actual", () => {
    const r = compareRange(null, { min: 0, max: 1 })
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("missing")
  })

  test("rejects malformed expected object", () => {
    const r = compareRange("10px", { min: "a", max: "b" } as unknown as {
      min: number
      max: number
    })
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("range expected")
  })

  test("rejects unparseable strings", () => {
    const r = compareRange("not-a-number", { min: 0, max: 1 })
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("cannot parse")
  })
})
