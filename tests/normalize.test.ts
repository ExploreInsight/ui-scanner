import { describe, expect, test } from "bun:test"

// ** import lib
import {
  expandSpacingShorthand,
  normalizeColor,
  normalizeFontWeight,
  normalizeProperty,
  parsePx,
  trimValue,
} from "../rules/normalize"

describe("trimValue", () => {
  test("trims whitespace", () => {
    expect(trimValue("  16px  ")).toBe("16px")
  })

  test("returns null for empty or whitespace-only", () => {
    expect(trimValue("")).toBeNull()
    expect(trimValue("   ")).toBeNull()
  })

  test("returns null for null input", () => {
    expect(trimValue(null)).toBeNull()
  })
})

describe("parsePx", () => {
  test("parses integer px values", () => {
    expect(parsePx("16px")).toBe(16)
    expect(parsePx("-8px")).toBe(-8)
  })

  test("parses decimal px values", () => {
    expect(parsePx("1.5px")).toBe(1.5)
  })

  test("returns null for non-px values", () => {
    expect(parsePx("1em")).toBeNull()
    expect(parsePx("16")).toBeNull()
    expect(parsePx("px")).toBeNull()
  })
})

describe("expandSpacingShorthand", () => {
  test("expands single value to all sides", () => {
    expect(expandSpacingShorthand("8px")).toEqual({
      top: "8px",
      right: "8px",
      bottom: "8px",
      left: "8px",
    })
  })

  test("expands two values to vertical + horizontal", () => {
    expect(expandSpacingShorthand("8px 16px")).toEqual({
      top: "8px",
      right: "16px",
      bottom: "8px",
      left: "16px",
    })
  })

  test("expands three values", () => {
    expect(expandSpacingShorthand("8px 16px 4px")).toEqual({
      top: "8px",
      right: "16px",
      bottom: "4px",
      left: "16px",
    })
  })

  test("expands four values", () => {
    expect(expandSpacingShorthand("1px 2px 3px 4px")).toEqual({
      top: "1px",
      right: "2px",
      bottom: "3px",
      left: "4px",
    })
  })

  test("returns null for empty input", () => {
    expect(expandSpacingShorthand("")).toBeNull()
  })
})

describe("normalizeColor", () => {
  test("normalizes rgb() to hex", () => {
    expect(normalizeColor("rgb(255, 0, 0)")).toBe("#ff0000")
  })

  test("normalizes rgba() with alpha to 8-digit hex", () => {
    expect(normalizeColor("rgba(0, 0, 0, 0.5)")).toBe("#00000080")
  })

  test("normalizes named colors", () => {
    expect(normalizeColor("red")).toBe("#ff0000")
    expect(normalizeColor("BLUE")).toBe("#0000ff")
  })

  test("normalizes 3-digit hex to 6-digit", () => {
    expect(normalizeColor("#f00")).toBe("#ff0000")
  })

  test("passes through 6-digit hex", () => {
    expect(normalizeColor("#ff0000")).toBe("#ff0000")
  })

  test("returns null for unknown values", () => {
    expect(normalizeColor("transparent")).toBeNull()
    expect(normalizeColor("notacolor")).toBeNull()
  })
})

describe("normalizeFontWeight", () => {
  test("normalizes 'normal' to 400", () => {
    expect(normalizeFontWeight("normal")).toBe("400")
  })
  test("normalizes 'bold' to 700", () => {
    expect(normalizeFontWeight("bold")).toBe("700")
  })
  test("passes numeric values", () => {
    expect(normalizeFontWeight("600")).toBe("600")
  })
})

describe("normalizeProperty", () => {
  test("normalizes color values for color properties", () => {
    expect(normalizeProperty("color", "rgb(0, 0, 0)")).toBe("#000000")
  })

  test("normalizes font-weight names", () => {
    expect(normalizeProperty("font-weight", "bold")).toBe("700")
  })

  test("trims generic properties", () => {
    expect(normalizeProperty("font-size", "  16px  ")).toBe("16px")
  })

  test("returns null for empty values", () => {
    expect(normalizeProperty("font-size", "")).toBeNull()
  })
})
