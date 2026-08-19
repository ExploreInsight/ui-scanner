import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { Window } from "happy-dom"

// ** import lib
import { extractStyles } from "../contents/dom-extractor"
import {
  ScanIdentityRegistry,
  attachScanId,
  clearScanIds,
  generateCssPath,
} from "../contents/element-identity"

const window = new Window()
const happyDocument = window.document

const STORED_GLOBALS = {
  document: (globalThis as unknown as Record<string, unknown>)["document"],
  window: (globalThis as unknown as Record<string, unknown>)["window"],
  getComputedStyle: (globalThis as unknown as Record<string, unknown>)[
    "getComputedStyle"
  ],
}

function applyGlobal(): void {
  ;(globalThis as unknown as Record<string, unknown>)["document"] =
    happyDocument
  ;(globalThis as unknown as Record<string, unknown>)["window"] = window
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    window.getComputedStyle.bind(window)
}

function restoreGlobal(): void {
  ;(globalThis as unknown as Record<string, unknown>)["document"] =
    STORED_GLOBALS.document
  ;(globalThis as unknown as Record<string, unknown>)["window"] =
    STORED_GLOBALS.window
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    STORED_GLOBALS.getComputedStyle
}

beforeEach(() => {
  applyGlobal()
  happyDocument.body.innerHTML = ""
})

afterEach(() => {
  restoreGlobal()
})

const asElement = (el: unknown) => el as unknown as Element
const asElements = (els: unknown) =>
  Array.from(els as ArrayLike<unknown>) as unknown as Element[]

describe("ScanIdentityRegistry — preserve/restore", () => {
  test("attaches a fresh id when no prior attribute was set", () => {
    const el = asElement(happyDocument.createElement("div"))
    const reg = new ScanIdentityRegistry()
    const id = reg.assign(el)
    expect(typeof id).toBe("string")
    expect(el.getAttribute("data-ui-audit-scan-id")).toBe(id)
    reg.clearAll()
    expect(el.hasAttribute("data-ui-audit-scan-id")).toBe(false)
  })

  test("restores the prior attribute value on clearAll", () => {
    const el = asElement(happyDocument.createElement("div"))
    el.setAttribute("data-ui-audit-scan-id", "ua-external-1")

    const reg = new ScanIdentityRegistry()
    reg.assign(el)
    expect(el.getAttribute("data-ui-audit-scan-id")).toMatch(/^ua-/)

    reg.clearAll()
    expect(el.getAttribute("data-ui-audit-scan-id")).toBe("ua-external-1")
  })

  test("removes the attribute on clearAll when nothing was there before", () => {
    const el = asElement(happyDocument.createElement("div"))
    const reg = new ScanIdentityRegistry()
    reg.assign(el)
    reg.clearAll()
    expect(el.hasAttribute("data-ui-audit-scan-id")).toBe(false)
  })

  test("restores prior values across many elements", () => {
    const a = asElement(happyDocument.createElement("div"))
    const b = asElement(happyDocument.createElement("span"))
    a.setAttribute("data-ui-audit-scan-id", "ua-prior-a")
    b.setAttribute("data-ui-audit-scan-id", "ua-prior-b")
    const reg = new ScanIdentityRegistry()
    reg.assign(a)
    reg.assign(b)
    reg.clearAll()
    expect(a.getAttribute("data-ui-audit-scan-id")).toBe("ua-prior-a")
    expect(b.getAttribute("data-ui-audit-scan-id")).toBe("ua-prior-b")
  })
})

describe("ScanIdentityRegistry — stable id per element across selectors", () => {
  test("assigning the same element twice returns the same id", () => {
    const el = asElement(happyDocument.createElement("div"))
    const reg = new ScanIdentityRegistry()
    const a = reg.assign(el)
    const b = reg.assign(el)
    expect(a).toBe(b)
  })

  test("extractStyles keeps one scanId per matching element across selectors", () => {
    happyDocument.body.innerHTML = `
      <section class="card"><h1 class="title">First</h1></section>
      <section class="card"><h1 class="title">Second</h1></section>
    `

    const allH1 = asElements(happyDocument.querySelectorAll("h1"))
    expect(allH1).toHaveLength(2)
    const sectionAroundFirst = allH1[0]!.parentElement!

    const reg = new ScanIdentityRegistry()
    // Two selectors both target the same section element.
    extractStyles([".card", "section"], ["font-size"], reg)

    const after = asElement(sectionAroundFirst)
    expect(after.getAttribute("data-ui-audit-scan-id")).toMatch(/^ua-/)
    // Cleanup should leave the inspected page untouched.
    reg.clearAll()
    expect(after.hasAttribute("data-ui-audit-scan-id")).toBe(false)
  })
})

describe("attachScanId + clearScanIds legacy path", () => {
  test("attachScanId sets attribute", () => {
    const el = asElement(happyDocument.createElement("div"))
    attachScanId(el, "ua-test")
    expect(el.getAttribute("data-ui-audit-scan-id")).toBe("ua-test")
  })
  test("clearScanIds removes attributes", () => {
    const a = asElement(happyDocument.createElement("div"))
    const b = asElement(happyDocument.createElement("span"))
    attachScanId(a, "ua-a")
    attachScanId(b, "ua-b")
    clearScanIds([a, b])
    expect(a.hasAttribute("data-ui-audit-scan-id")).toBe(false)
    expect(b.hasAttribute("data-ui-audit-scan-id")).toBe(false)
  })
})

describe("generateCssPath regressions", () => {
  test("uses id when present", () => {
    happyDocument.body.innerHTML = '<div id="root"><span id="leaf"></span></div>'
    const leaf = asElement(happyDocument.getElementById("leaf"))
    expect(generateCssPath(leaf)).toBe("html > body > div#root > span#leaf")
  })

  test("returns null for disconnected element", () => {
    const el = asElement(happyDocument.createElement("div"))
    expect(generateCssPath(el)).toBeNull()
  })
})
