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
  test("string round-trips through regex operator", () => {
    const wire = serializeExpected("16px")
    const out = deserializeExpected("regex", wire)
    expect(out).toBe("16px")
  })

  test("RegExp round-trips with source AND flags preserved", () => {
    const original = /^1[46]px$/i
    const out = deserializeExpected("regex", serializeExpected(original))
    expect(out).toBeInstanceOf(RegExp)
    expect((out as RegExp).source).toBe(original.source)
    expect((out as RegExp).flags).toBe(original.flags)
    expect((out as RegExp).test("16PX")).toBe(true)
  })

  test("RegExp without flags preserves empty flag string", () => {
    const original = /^foo$/
    const out = deserializeExpected("regex", serializeExpected(original))
    expect((out as RegExp).flags).toBe("")
  })

  test("range expected passes through unchanged", () => {
    const original = { min: 12, max: 16 }
    const out = deserializeExpected("range", serializeExpected(original))
    expect(out).toEqual(original)
  })

  test("oneOf expected passes through unchanged", () => {
    const original = ["flex", "block", "grid"]
    const out = deserializeExpected("oneOf", serializeExpected(original))
    expect(out).toEqual(original)
  })

  test("exists operator deserializes to undefined", () => {
    const out = deserializeExpected("exists", null)
    expect(out).toBeUndefined()
  })
})

function makeRule(partial: Partial<DesignRule>): DesignRule {
  return {
    id: partial.id ?? "r",
    category: partial.category ?? "typography",
    property: partial.property ?? "font-size",
    selector: partial.selector ?? "h1",
    operator: partial.operator ?? "exact",
    expected: partial.expected ?? "16px",
    severity: partial.severity ?? "error",
    description: partial.description ?? "desc",
    ...(partial.tolerance !== undefined ? { tolerance: partial.tolerance } : {}),
  }
}

describe("ruleToWire / wireToRule", () => {
  test("round-trips a rule with string expected (exact)", () => {
    const original = makeRule({ id: "str-rule", expected: "16px" })
    const back = wireToRule(ruleToWire(original))
    expect(back).toEqual(original)
  })

  test("round-trips a rule with RegExp expected (regex)", () => {
    const original = makeRule({
      id: "rx-rule",
      operator: "regex",
      expected: /^16px$/,
    })
    const back = wireToRule(ruleToWire(original))
    expect(back.expected).toBeInstanceOf(RegExp)
    expect((back.expected as RegExp).source).toBe("^16px$")
  })

  test("round-trips a rule with oneOf expected", () => {
    const original = makeRule({
      id: "oneof-rule",
      operator: "oneOf",
      expected: ["flex", "block", "grid"],
    })
    const back = wireToRule(ruleToWire(original))
    expect(back.expected).toEqual(["flex", "block", "grid"])
  })

  test("round-trips a rule with range expected", () => {
    const original = makeRule({
      id: "range-rule",
      operator: "range",
      expected: { min: 12, max: 16 },
    })
    const back = wireToRule(ruleToWire(original))
    expect(back.expected).toEqual({ min: 12, max: 16 })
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
