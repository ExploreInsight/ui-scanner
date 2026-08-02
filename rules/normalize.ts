// ** import types
import type { ElementStyles } from "./types"

// ─── Whitespace ──────────────────────────────────────────────────────

export function trimValue(value: string | null): string | null {
  if (value === null) return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

// ─── Pixel parsing ──────────────────────────────────────────────────

export function parsePx(value: string): number | null {
  const match = value.match(/^(-?\d+(?:\.\d+)?)px$/)
  return match && match[1] !== undefined ? parseFloat(match[1]) : null
}

// ─── Spacing longhand expansion ──────────────────────────────────────
// Splits CSS shorthand like "8px 16px" into the four sides.
// Returns null for non-spacing properties or invalid input.

type Side = "top" | "right" | "bottom" | "left"
export type SpacingSides = Record<Side, string>

export function expandSpacingShorthand(
  value: string,
): SpacingSides | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parts = trimmed.split(/\s+/)
  if (parts.length === 0) return null

  let top: string
  let right: string
  let bottom: string
  let left: string

  if (parts.length === 1) {
    top = right = bottom = left = parts[0]!
  } else if (parts.length === 2) {
    top = bottom = parts[0]!
    right = left = parts[1]!
  } else if (parts.length === 3) {
    top = parts[0]!
    right = left = parts[1]!
    bottom = parts[2]!
  } else {
    top = parts[0]!
    right = parts[1]!
    bottom = parts[2]!
    left = parts[3]!
  }

  return { top, right, bottom, left }
}

// ─── Color normalization ─────────────────────────────────────────────
// Converts rgb()/rgba()/named-color to lowercase hex (#rrggbb[aa]).
// Returns null if not a recognized color format.

export function normalizeColor(value: string): string | null {
  const trimmed = value.trim().toLowerCase()
  if (!trimmed) return null

  if (trimmed.startsWith("#")) {
    return normalizeHex(trimmed)
  }

  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(
    trimmed,
  )
  if (rgbMatch) {
    const r = clampByte(Number(rgbMatch[1]))
    const g = clampByte(Number(rgbMatch[2]))
    const b = clampByte(Number(rgbMatch[3]))
    const a = rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1
    const hex =
      "#" +
      toHex(r) +
      toHex(g) +
      toHex(b) +
      (a < 1 ? toHex(Math.round(a * 255)) : "")
    return hex
  }

  return namedColorToHex(trimmed)
}

function normalizeHex(value: string): string | null {
  const hex = value.toLowerCase()
  if (/^#[0-9a-f]{3}$/.test(hex)) {
    return (
      "#" +
      hex[1] +
      hex[1] +
      hex[2] +
      hex[2] +
      hex[3] +
      hex[3]
    )
  }
  if (/^#[0-9a-f]{6}$/.test(hex)) return hex
  if (/^#[0-9a-f]{8}$/.test(hex)) return hex
  return null
}

function clampByte(n: number): number {
  if (Number.isNaN(n)) return 0
  return Math.max(0, Math.min(255, Math.round(n)))
}

function toHex(n: number): string {
  return clampByte(n).toString(16).padStart(2, "0")
}

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  cyan: "#00ffff",
  magenta: "#ff00ff",
  silver: "#c0c0c0",
  gray: "#808080",
  grey: "#808080",
  maroon: "#800000",
  olive: "#808000",
  lime: "#00ff00",
  aqua: "#00ffff",
  teal: "#008080",
  navy: "#000080",
  fuchsia: "#ff00ff",
  purple: "#800080",
  orange: "#ffa500",
  pink: "#ffc0cb",
}

function namedColorToHex(name: string): string | null {
  return NAMED_COLORS[name] ?? null
}

// ─── Font-weight normalization ───────────────────────────────────────
// Converts common names to numeric weights.

export function normalizeFontWeight(value: string): string {
  const trimmed = value.trim().toLowerCase()
  switch (trimmed) {
    case "normal":
      return "400"
    case "bold":
      return "700"
    case "lighter":
      return "100"
    case "bolder":
      return "900"
    default:
      return trimmed
  }
}

// ─── Top-level normalizer ────────────────────────────────────────────

export function normalizeProperty(
  property: string,
  value: string | null,
): string | null {
  const trimmed = trimValue(value)
  if (trimmed === null) return null

  if (
    property === "color" ||
    property === "background-color" ||
    property === "border-color"
  ) {
    return normalizeColor(trimmed) ?? trimmed
  }

  if (property === "font-weight") {
    return normalizeFontWeight(trimmed)
  }

  return trimmed
}

// ─── Read element styles with normalization ─────────────────────────

export function readProperty(
  styles: ElementStyles,
  property: string,
): string | null {
  return normalizeProperty(property, styles.styles[property] ?? null)
}
