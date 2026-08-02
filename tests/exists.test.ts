import { describe, expect, test } from "bun:test"

// ** import lib
import { compareExists } from "../rules/comparators/exists"

describe("compareExists", () => {
  test("passes when actual has any non-empty value", () => {
    expect(compareExists("8px").passed).toBe(true)
    expect(compareExists("0").passed).toBe(true)
  })

  test("fails when actual is null", () => {
    const r = compareExists(null)
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("missing")
  })

  test("fails when actual is empty string", () => {
    const r = compareExists("")
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("missing")
  })
})
