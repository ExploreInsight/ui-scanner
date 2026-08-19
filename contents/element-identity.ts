// ** import types
import type { ElementIdentity } from "../rules/types"

const SCAN_ID_ATTR = "data-ui-audit-scan-id"
const TEXT_PREVIEW_LIMIT = 50

let scanCounter = 0

export class ScanIdentityRegistry {
  private readonly idByElement = new WeakMap<Element, string>()
  private readonly entries: Array<{ el: Element; priorValue: string | null }> = []

  assign(el: Element): string {
    const priorValue = el.getAttribute(SCAN_ID_ATTR)
    let id = this.idByElement.get(el)
    if (id && this.entries.find((e) => e.el === el)) {
      return id
    }
    if (!id) {
      id = makeScanId()
      this.idByElement.set(el, id)
    }
    if (priorValue !== null) {
      el.setAttribute(SCAN_ID_ATTR, id)
      const existing = this.entries.find((e) => e.el === el)
      if (existing) existing.priorValue = priorValue
      else this.entries.push({ el, priorValue })
    } else {
      el.setAttribute(SCAN_ID_ATTR, id)
      const existing = this.entries.find((e) => e.el === el)
      if (!existing) this.entries.push({ el, priorValue: null })
    }
    return id
  }

  clearAll(): void {
    for (const { el, priorValue } of this.entries) {
      if (priorValue === null) {
        el.removeAttribute(SCAN_ID_ATTR)
      } else {
        el.setAttribute(SCAN_ID_ATTR, priorValue)
      }
    }
    this.entries.length = 0
  }

  size(): number {
    return this.entries.length
  }
}

export const ScanContext = ScanIdentityRegistry

export function makeScanId(): string {
  scanCounter += 1
  const random = Math.random().toString(36).slice(2, 8)
  return `ua-${scanCounter.toString(36)}-${random}`
}

export function attachScanId(el: Element, scanId: string): void {
  el.setAttribute(SCAN_ID_ATTR, scanId)
}

export function clearScanIds(elements: Iterable<Element>): void {
  for (const el of elements) {
    el.removeAttribute(SCAN_ID_ATTR)
  }
}

export function generateCssPath(el: Element): string | null {
  if (!el.isConnected) return null

  const parts: string[] = []
  let current: Element | null = el

  while (current && current !== document.documentElement) {
    const parent: Element | null = current.parentElement
    if (!parent) break

    const tag = current.tagName.toLowerCase()
    const hasUniqueId = current.id

    const currentTag = current.tagName
    const sameTagSiblings: Element[] = []
    for (const child of Array.from(parent.children)) {
      if (child.tagName === currentTag) sameTagSiblings.push(child)
    }

    let segment = tag
    if (hasUniqueId) {
      segment = `${tag}#${escapeId(current.id)}`
    } else if (sameTagSiblings.length > 1) {
      const index = sameTagSiblings.indexOf(current) + 1
      segment = `${tag}:nth-of-type(${index})`
    }
    parts.unshift(segment)

    current = parent
  }

  if (current === document.documentElement) {
    parts.unshift("html")
  }

  return parts.length > 0 ? parts.join(" > ") : null
}

export function captureIdentity(el: Element, scanId: string): ElementIdentity {
  const rect = el.getBoundingClientRect()
  const identity: ElementIdentity = {
    scanId,
    tagName: el.tagName.toLowerCase(),
    cssPath: generateCssPath(el),
    id: el.id || null,
    classNames: Array.from(el.classList),
    textPreview: readTextPreview(el),
    bounds: {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    },
  }
  return identity
}

function readTextPreview(el: Element): string | null {
  const text = el.textContent?.trim()
  if (!text) return null
  return text.length > TEXT_PREVIEW_LIMIT
    ? text.slice(0, TEXT_PREVIEW_LIMIT)
    : text
}

function escapeId(id: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(id)
  }
  return id.replace(/([^\w-])/g, "\\$1")
}
