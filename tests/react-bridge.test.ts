import {
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from "bun:test"

// ** import types
import type { SourceContext } from "../packages/react-bridge/src/types"

const getElementContext = mock(
  async (_el: Element): Promise<unknown> => {
    throw new Error("not mocked")
  },
)
const isElementGrabbable = mock((_el: Element): boolean => true)

mock.module("react-grab/primitives", () => ({
  getElementContext,
  isElementGrabbable,
}))

const { getSourceContext, isElementInReactTree } = await import(
  "../packages/react-bridge/src/react-grab-mapper"
)

function fakeEl(): Element {
  return {} as Element
}

beforeEach(() => {
  getElementContext.mockReset()
  isElementGrabbable.mockReset()
  isElementGrabbable.mockImplementation(() => true)
})

afterEach(() => {
  mock.restore()
})

describe("getSourceContext", () => {
  test("returns resolved status when both componentName and filePath present", async () => {
    isElementGrabbable.mockImplementation(() => true)
    getElementContext.mockImplementation(async () => ({
      componentName: "ProductCard",
      filePath: "/src/components/ProductCard.tsx",
      lineNumber: 12,
      columnNumber: 5,
      stackString: "ProductCard\nApp\ndiv",
    }))

    const ctx = await getSourceContext(fakeEl())
    expect(ctx.status).toBe("resolved")
    expect(ctx.framework).toBe("react")
    expect(ctx.componentName).toBe("ProductCard")
    expect(ctx.filePath).toBe("/src/components/ProductCard.tsx")
    expect(ctx.lineNumber).toBe(12)
    expect(ctx.columnNumber).toBe(5)
    expect(ctx.componentStack).toEqual(["ProductCard", "App", "div"])
  })

  test("returns partial status when only one of name/file present", async () => {
    getElementContext.mockImplementation(async () => ({
      componentName: "AnonymousDiv",
      filePath: null,
      lineNumber: null,
      columnNumber: null,
    }))

    const ctx = await getSourceContext(fakeEl())
    expect(ctx.status).toBe("partial")
    expect(ctx.componentName).toBe("AnonymousDiv")
    expect(ctx.filePath).toBeNull()
  })

  test("returns unavailable when isElementGrabbable is false", async () => {
    isElementGrabbable.mockImplementation(() => false)
    const ctx = await getSourceContext(fakeEl())
    expect(ctx.status).toBe("unavailable")
    expect(getElementContext).not.toHaveBeenCalled()
  })

  test("returns unavailable when both name and filePath are missing", async () => {
    getElementContext.mockImplementation(async () => ({
      componentName: null,
      filePath: null,
      lineNumber: null,
      columnNumber: null,
    }))
    const ctx = await getSourceContext(fakeEl())
    expect(ctx.status).toBe("unavailable")
  })

  test("returns error when getElementContext throws", async () => {
    getElementContext.mockImplementation(async () => {
      throw new Error("fiber not found")
    })
    const ctx = await getSourceContext(fakeEl())
    expect(ctx.status).toBe("error")
    expect(ctx.errorMessage).toBe("fiber not found")
  })

  test("preserves stack string as lines, trimmed, no empties", async () => {
    getElementContext.mockImplementation(async () => ({
      componentName: "X",
      filePath: "/a.tsx",
      lineNumber: 1,
      columnNumber: 1,
      stackString: "  X  \n\nY\n  \nZ",
    }))
    const ctx = await getSourceContext(fakeEl())
    expect(ctx.componentStack).toEqual(["X", "Y", "Z"])
  })

  test("omits lineNumber when null", async () => {
    getElementContext.mockImplementation(async () => ({
      componentName: "X",
      filePath: "/a.tsx",
      lineNumber: null,
      columnNumber: null,
    }))
    const ctx = await getSourceContext(fakeEl())
    expect(ctx.lineNumber).toBeUndefined()
    expect(ctx.columnNumber).toBeUndefined()
  })
})

describe("isElementInReactTree", () => {
  test("returns true when grabbable", () => {
    isElementGrabbable.mockImplementation(() => true)
    expect(isElementInReactTree(fakeEl())).toBe(true)
  })

  test("returns false when not grabbable", () => {
    isElementGrabbable.mockImplementation(() => false)
    expect(isElementInReactTree(fakeEl())).toBe(false)
  })

  test("returns false when isElementGrabbable throws", () => {
    isElementGrabbable.mockImplementation(() => {
      throw new Error("boom")
    })
    expect(isElementInReactTree(fakeEl())).toBe(false)
  })
})
