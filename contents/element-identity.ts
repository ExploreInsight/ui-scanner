// ** import types
import type { ElementIdentity } from "../rules/types"

const SCAN_ID_ATTR = "data-ui-audit-scan-id"
const TEXT_PREVIEW_LIMIT = 50

let scanCounter = 0

export class ScanContext {
  private entries: Array<{ el: Element; priorValue: string | null }> = []

  register(elements: Iterable<Element>): void {
    for (const el of elements) {
      const priorValue = el.getAttribute(SCAN_ID_ATTR)
      this.entries.push({ el, priorValue })
    }
  }

  clearAll(): void {
    for (const entry of this.entries) {
      const { el, priorValue } = entry
      if (priorValue === null) {
        el.removeAttribute(SCAN_ID_ATTR)
      } else {
        el.setAttribute(SCAN_ID_ATTR, priorValue)
      }
    }
    this.entries = []
  }

  size(): number {
    return this.entries.length
  }
}

export function makeScanId(): string {
  scanCounter += 1
  const random = Math.random().toString(36).slice(2, 8)
  return `ua-${scanCounter.toString(36)}-${random}`
}

export function attachScanId(el: Element, scanId: string): void {
  // Only set if not already present — preserving the original value is
  // the ScanContext's job. This guard keeps the attribute lifecycle
  // safe even if a downstream caller forgets to register.
  if (!el.hasAttribute(SCAN_ID_ATTR)) {
    el.setAttribute(SCAN_ID_ATTR, scanId)
  }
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

export function captureIdentity(
  el: Element,
  scanId: string,
): ElementIdentity {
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
