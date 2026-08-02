import { beforeEach, describe, expect, test } from "bun:test"
import { Window } from "happy-dom"

// ** import lib
import {
  attachScanId,
  captureIdentity,
  clearScanIds,
  generateCssPath,
  makeScanId,
} from "../contents/element-identity"

const window = new Window()
const happyDocument = window.document

// Production code (contents/element-identity.ts) reads `document` from
// the global, since the content script runs in the page world. Expose
// happy-dom's document globally so the same code works under test.
;(globalThis as unknown as Record<string, unknown>)["document"] =
  happyDocument

// happy-dom's Element is structurally compatible with the lib.dom.d.ts
// Element but TypeScript treats them as distinct. Cast through unknown.
const asElement = (el: unknown) => el as unknown as Element
const asElements = (els: unknown) =>
  Array.from(els as ArrayLike<unknown>) as unknown as Element[]

beforeEach(() => {
  happyDocument.body.innerHTML = ""
})

describe("makeScanId", () => {
  test("returns a string with the ua- prefix", () => {
    const id = makeScanId()
    expect(typeof id).toBe("string")
    expect(id.startsWith("ua-")).toBe(true)
  })

  test("returns unique ids on consecutive calls", () => {
    const a = makeScanId()
    const b = makeScanId()
    expect(a).not.toBe(b)
  })
})

describe("attachScanId / clearScanIds", () => {
  test("attaches data-ui-audit-scan-id attribute", () => {
    const el = asElement(happyDocument.createElement("div"))
    attachScanId(el, "ua-test-1")
    expect(el.getAttribute("data-ui-audit-scan-id")).toBe("ua-test-1")
  })

  test("clears the attribute on the same element", () => {
    const el = asElement(happyDocument.createElement("div"))
    attachScanId(el, "ua-test-2")
    clearScanIds([el])
    expect(el.getAttribute("data-ui-audit-scan-id")).toBeNull()
  })

  test("clears multiple elements", () => {
    const a = asElement(happyDocument.createElement("div"))
    const b = asElement(happyDocument.createElement("span"))
    attachScanId(a, "ua-a")
    attachScanId(b, "ua-b")
    clearScanIds([a, b])
    expect(a.getAttribute("data-ui-audit-scan-id")).toBeNull()
    expect(b.getAttribute("data-ui-audit-scan-id")).toBeNull()
  })
})

describe("generateCssPath", () => {
  test("returns null for disconnected elements", () => {
    const el = asElement(happyDocument.createElement("div"))
    expect(generateCssPath(el)).toBeNull()
  })

  test("uses id when present and walks full path", () => {
    happyDocument.body.innerHTML = '<div id="root"><span id="leaf">x</span></div>'
    const leaf = asElement(happyDocument.getElementById("leaf"))
    expect(generateCssPath(leaf)).toBe("html > body > div#root > span#leaf")
  })

  test("uses :nth-of-type when sibling count > 1 (no id), else bare tag", () => {
    happyDocument.body.innerHTML = "<ul><li>a</li><li>b</li><li>c</li></ul>"
    const third = asElement(happyDocument.querySelectorAll("li")[2])
    expect(generateCssPath(third)).toBe("html > body > ul > li:nth-of-type(3)")
  })

  test("prefers id selector over nth-of-type when id is present", () => {
    happyDocument.body.innerHTML =
      '<ul><li>a</li><li>b</li><li id="third">c</li></ul>'
    const third = asElement(happyDocument.getElementById("third"))
    expect(generateCssPath(third)).toBe("html > body > ul > li#third")
  })

  test("uses bare tag when unique among siblings", () => {
    happyDocument.body.innerHTML = '<div><article><p id="x">y</p></article></div>'
    const p = asElement(happyDocument.getElementById("x"))
    expect(generateCssPath(p)).toBe("html > body > div > article > p#x")
  })

  test("escapes special characters in ids", () => {
    happyDocument.body.innerHTML = '<div><span id="weird.id">x</span></div>'
    const span = asElement(happyDocument.querySelector("span"))
    const path = generateCssPath(span)
    expect(path).toContain("span#")
    expect(path).not.toContain("span#weird.id")
  })
})

describe("captureIdentity", () => {
  test("captures tagName, classes, id, and textPreview", () => {
    happyDocument.body.innerHTML =
      '<div class="card highlighted" id="c1"><p>Hello world</p></div>'
    const el = asElement(happyDocument.getElementById("c1"))
    const id = captureIdentity(el, "ua-1-x")

    expect(id.scanId).toBe("ua-1-x")
    expect(id.tagName).toBe("div")
    expect(id.id).toBe("c1")
    expect(id.classNames).toEqual(["card", "highlighted"])
    expect(id.textPreview).toBe("Hello world")
    expect(id.cssPath).toContain("div#c1")
  })

  test("returns null id when element has none", () => {
    happyDocument.body.innerHTML = "<div></div>"
    const el = asElement(happyDocument.querySelector("div"))
    const id = captureIdentity(el, "ua-2-y")
    expect(id.id).toBeNull()
  })

  test("returns null textPreview for empty elements", () => {
    happyDocument.body.innerHTML = "<div></div>"
    const el = asElement(happyDocument.querySelector("div"))
    const id = captureIdentity(el, "ua-3-z")
    expect(id.textPreview).toBeNull()
  })

  test("truncates textPreview to 50 chars", () => {
    const long = "x".repeat(80)
    happyDocument.body.innerHTML = `<div>${long}</div>`
    const el = asElement(happyDocument.querySelector("div"))
    const id = captureIdentity(el, "ua-4-w")
    expect(id.textPreview?.length).toBe(50)
  })

  test("captures bounds with numeric x/y/width/height", () => {
    happyDocument.body.innerHTML =
      '<div id="b" style="width:100px;height:50px"></div>'
    const el = asElement(happyDocument.getElementById("b"))
    const id = captureIdentity(el, "ua-5-v")
    expect(typeof id.bounds.x).toBe("number")
    expect(typeof id.bounds.y).toBe("number")
    expect(typeof id.bounds.width).toBe("number")
    expect(typeof id.bounds.height).toBe("number")
  })
})
