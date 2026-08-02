import { describe, expect, test } from "bun:test"

// ** import types
import type { DesignRule } from "../rules/types"

// ** import lib
import {
  deserializeExpected,
  isWireRegex,
  ruleToWire,
  serializeExpected,
  wireToRule,
} from "../contents/types"

describe("isWireRegex", () => {
  test("accepts a real WireRegex object", () => {
    expect(isWireRegex({ __regex: true, source: "foo", flags: "i" })).toBe(
      true,
    )
  })

  test("rejects strings", () => {
    expect(isWireRegex("foo")).toBe(false)
  })

  test("rejects null and undefined", () => {
    expect(isWireRegex(null)).toBe(false)
    expect(isWireRegex(undefined)).toBe(false)
  })

  test("rejects plain objects", () => {
    expect(isWireRegex({})).toBe(false)
    expect(isWireRegex({ source: "foo" })).toBe(false)
  })

  test("rejects objects with wrong field types", () => {
    expect(isWireRegex({ __regex: true, source: 1, flags: "i" })).toBe(false)
    expect(isWireRegex({ __regex: true, source: "foo", flags: 1 })).toBe(false)
  })
})

describe("serializeExpected / deserializeExpected", () => {
  test("string round-trips as string", () => {
    const out = deserializeExpected(serializeExpected("16px"))
    expect(out).toBe("16px")
  })

  test("RegExp round-trips with source AND flags preserved", () => {
    const original = /^1[46]px$/i
    const out = deserializeExpected(serializeExpected(original))
    expect(out).toBeInstanceOf(RegExp)
    expect((out as RegExp).source).toBe(original.source)
    expect((out as RegExp).flags).toBe(original.flags)
    expect((out as RegExp).test("16PX")).toBe(true)
  })

  test("RegExp without flags preserves empty flag string", () => {
    const original = /^foo$/
    const out = deserializeExpected(serializeExpected(original))
    expect((out as RegExp).flags).toBe("")
  })
})

function makeRule(partial: Partial<DesignRule>): DesignRule {
  return {
    id: partial.id ?? "r",
    category: partial.category ?? "typography",
    property: partial.property ?? "font-size",
    selector: partial.selector ?? "h1",
    expected: partial.expected ?? "16px",
    severity: partial.severity ?? "error",
    description: partial.description ?? "desc",
    ...(partial.tolerance !== undefined ? { tolerance: partial.tolerance } : {}),
  }
}

describe("ruleToWire / wireToRule", () => {
  test("round-trips a rule with string expected", () => {
    const original = makeRule({ id: "str-rule", expected: "16px" })
    const back = wireToRule(ruleToWire(original))
    expect(back).toEqual(original)
  })

  test("round-trips a rule with RegExp expected", () => {
    const original = makeRule({ id: "rx-rule", expected: /^16px$/ })
    const back = wireToRule(ruleToWire(original))
    expect(back.expected).toBeInstanceOf(RegExp)
    expect((back.expected as RegExp).source).toBe("^16px$")
  })

  test("round-trips tolerance when present", () => {
    const original = makeRule({ id: "tol", tolerance: 2 })
    const back = wireToRule(ruleToWire(original))
    expect(back.tolerance).toBe(2)
  })

  test("omits tolerance when absent", () => {
    const original = makeRule({ id: "no-tol" })
    const back = wireToRule(ruleToWire(original))
    expect(back.tolerance).toBeUndefined()
  })
})
