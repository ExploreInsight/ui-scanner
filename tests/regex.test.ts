import { describe, expect, test } from "bun:test"

// ** import lib
import { compareRegex } from "../rules/comparators/regex"

describe("compareRegex", () => {
  test("matches via RegExp instance", () => {
    expect(compareRegex("16px", /^1[46]px$/).passed).toBe(true)
  })

  test("matches via regex string source", () => {
    expect(compareRegex("16px", "^1[46]px$").passed).toBe(true)
  })

  test("matches case-insensitively when flags include i", () => {
    expect(compareRegex("RGB(0,0,0)", new RegExp("^rgb", "i")).passed).toBe(true)
  })

  test("rejects non-matching value", () => {
    expect(compareRegex("rgb(...)", /^rgba/).passed).toBe(false)
  })

  test("rejects null actual", () => {
    const r = compareRegex(null, "^rgb")
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("missing")
  })

  test("rejects non-string non-RegExp expected", () => {
    const r = compareRegex("16px", 42)
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("regex expected")
  })

  test("rejects invalid regex string", () => {
    const r = compareRegex("anything", "[unclosed")
    expect(r.passed).toBe(false)
    expect(r.reason).toContain("invalid regex")
  })
})
