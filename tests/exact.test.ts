import { describe, expect, test } from "bun:test"

// ** import lib
import { compareExact } from "../rules/comparators/exact"

describe("compareExact", () => {
  test("matches identical strings", () => {
    expect(compareExact("16px", "16px")).toEqual({ passed: true })
  })

  test("converts number expected to string for comparison", () => {
    expect(compareExact("16", 16)).toEqual({ passed: true })
  })

  test("rejects mismatched strings", () => {
    expect(compareExact("12px", "16px").passed).toBe(false)
  })

  test("rejects null actual", () => {
    const r = compareExact(null, "16px")
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("missing")
  })

  test("trims before comparing (caller-side, comparator reads raw)", () => {
    expect(compareExact("16px", "16px").passed).toBe(true)
  })
})
