import { describe, expect, test } from "bun:test"

// ** import lib
import { compareValues } from "../rules/compare"

describe("compareValues", () => {
  describe("exact match", () => {
    test("returns true when actual equals expected string", () => {
      expect(compareValues({ expected: "16px", actual: "16px" })).toBe(true)
    })

    test("returns false when actual differs", () => {
      expect(compareValues({ expected: "16px", actual: "12px" })).toBe(false)
    })

    test("returns false when actual is null", () => {
      expect(compareValues({ expected: "16px", actual: null })).toBe(false)
    })
  })

  describe("RegExp expected", () => {
    test("matches regex pattern", () => {
      expect(
        compareValues({ expected: /^rgba?\(/, actual: "rgb(0, 0, 0)" }),
      ).toBe(true)
    })

    test("rejects non-matching value", () => {
      expect(
        compareValues({ expected: /^rgba?\(/, actual: "transparent" }),
      ).toBe(false)
    })

    test("returns false when actual is null", () => {
      expect(compareValues({ expected: /^rgba?\(/, actual: null })).toBe(false)
    })
  })

  describe("regex-like string expected", () => {
    test("matches via anchors and alternation", () => {
      expect(
        compareValues({ expected: "^(flex|block|grid)$", actual: "flex" }),
      ).toBe(true)
    })

    test("matches via character class", () => {
      expect(compareValues({ expected: "[48]px", actual: "4px" })).toBe(true)
      expect(compareValues({ expected: "[48]px", actual: "8px" })).toBe(true)
    })

    test("matches via escape sequence", () => {
      expect(
        compareValues({ expected: "\\d+px", actual: "16px" }),
      ).toBe(true)
    })

    test("rejects non-matching value", () => {
      expect(
        compareValues({ expected: "^(flex|block|grid)$", actual: "inline" }),
      ).toBe(false)
    })

    test("falls back to false on invalid regex", () => {
      expect(
        compareValues({ expected: "[unclosed", actual: "anything" }),
      ).toBe(false)
    })
  })

  describe("tolerance", () => {
    test("accepts value within tolerance", () => {
      expect(
        compareValues({ expected: "16px", actual: "18px", tolerance: 2 }),
      ).toBe(true)
    })

    test("rejects value outside tolerance", () => {
      expect(
        compareValues({ expected: "16px", actual: "20px", tolerance: 2 }),
      ).toBe(false)
    })

    test("accepts exact match even with tolerance", () => {
      expect(
        compareValues({ expected: "16px", actual: "16px", tolerance: 5 }),
      ).toBe(true)
    })

    test("falls back to exact when expected is not px", () => {
      expect(
        compareValues({ expected: "red", actual: "red", tolerance: 2 }),
      ).toBe(true)
    })
  })
})
