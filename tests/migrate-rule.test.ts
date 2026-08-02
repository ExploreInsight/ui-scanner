import { describe, expect, test } from "bun:test"

// ** import lib
import { migrateRule, migrateRules, RULE_SCHEMA_VERSION } from "../rules/migrate-rule"

describe("RULE_SCHEMA_VERSION", () => {
  test("is 2", () => {
    expect(RULE_SCHEMA_VERSION).toBe(2)
  })
})

describe("migrateRule — V2 passthrough", () => {
  test("passes through V2 rule with exact operator unchanged", () => {
    const input = {
      id: "r",
      category: "typography",
      property: "font-size",
      selector: "h1",
      operator: "exact",
      expected: "16px",
      severity: "error",
      description: "h1 must be 16px",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(false)
    expect(result?.rule).toMatchObject(input)
  })

  test("passes through V2 rule with oneOf operator unchanged", () => {
    const input = {
      id: "r",
      category: "layout",
      property: "display",
      selector: "nav",
      operator: "oneOf",
      expected: ["flex", "block", "grid"],
      severity: "warning",
      description: "nav must use a layout display value",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(false)
    expect(result?.rule.operator).toBe("oneOf")
    expect(result?.rule.expected).toEqual(["flex", "block", "grid"])
  })

  test("passes through V2 rule with range operator unchanged", () => {
    const input = {
      id: "r",
      category: "spacing",
      property: "padding-top",
      selector: "main",
      operator: "range",
      expected: { min: 16, max: 32 },
      severity: "info",
      description: "main padding-top in 16-32px",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(false)
    expect(result?.rule.expected).toEqual({ min: 16, max: 32 })
  })

  test("passes through V2 rule with exists operator", () => {
    const input = {
      id: "r",
      category: "spacing",
      property: "padding",
      selector: "main",
      operator: "exists",
      severity: "warning",
      description: "main has padding",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(false)
    expect(result?.rule.expected).toBeUndefined()
  })
})

describe("migrateRule — V1 inference", () => {
  test("infers exact for plain string expected", () => {
    const input = {
      id: "r",
      category: "typography",
      property: "font-size",
      selector: "h1",
      expected: "16px",
      severity: "error",
      description: "h1",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(true)
    expect(result?.rule.operator).toBe("exact")
    expect(result?.rule.expected).toBe("16px")
    expect(result?.notes[0]).toContain("exact")
  })

  test("infers regex for string with regex hints", () => {
    const input = {
      id: "r",
      category: "colors",
      property: "color",
      selector: "p",
      expected: "^rgba?\\(",
      severity: "error",
      description: "color",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(true)
    expect(result?.rule.operator).toBe("regex")
  })

  test("infers regex for RegExp instance", () => {
    const input = {
      id: "r",
      category: "typography",
      property: "font-family",
      selector: "h1",
      expected: /^system-ui/i,
      severity: "warning",
      description: "heading font",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(true)
    expect(result?.rule.operator).toBe("regex")
    expect(result?.rule.expected).toBe("^system-ui")
  })

  test("infers exact for number expected", () => {
    const input = {
      id: "r",
      category: "spacing",
      property: "padding-top",
      selector: "main",
      expected: 16,
      severity: "info",
      description: "padding",
    }
    const result = migrateRule(input)
    expect(result?.migrated).toBe(true)
    expect(result?.rule.operator).toBe("exact")
    expect(result?.rule.expected).toBe("16")
  })
})

describe("migrateRule — invalid input", () => {
  test("returns null for non-object", () => {
    expect(migrateRule(null)).toBeNull()
    expect(migrateRule("string")).toBeNull()
    expect(migrateRule(42)).toBeNull()
  })

  test("returns null when required fields are missing", () => {
    expect(
      migrateRule({ category: "typography", property: "x", selector: "x" }),
    ).toBeNull()
  })

  test("returns null when category is invalid", () => {
    expect(
      migrateRule({
        id: "r",
        category: "made-up",
        property: "x",
        selector: "x",
        expected: "y",
        severity: "error",
        description: "d",
      }),
    ).toBeNull()
  })

  test("returns null when severity is invalid", () => {
    expect(
      migrateRule({
        id: "r",
        category: "typography",
        property: "x",
        selector: "x",
        expected: "y",
        severity: "catastrophic",
        description: "d",
      }),
    ).toBeNull()
  })

  test("returns null when expected cannot be coerced", () => {
    expect(
      migrateRule({
        id: "r",
        category: "typography",
        property: "x",
        selector: "x",
        expected: { random: "object" },
        severity: "error",
        description: "d",
      }),
    ).toBeNull()
  })
})

describe("migrateRules", () => {
  test("filters out invalid rules", () => {
    const result = migrateRules([
      {
        id: "good",
        category: "typography",
        property: "font-size",
        selector: "h1",
        expected: "16px",
        severity: "error",
        description: "h1",
      },
      null,
      { random: "object" },
    ])
    expect(result).toHaveLength(1)
    expect(result[0]?.id).toBe("good")
  })
})
