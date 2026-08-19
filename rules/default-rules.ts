// ** import types
import type { DesignRule } from "./types"

export const DEFAULT_RULES: DesignRule[] = [
  // ─── Typography ───
  {
    id: "typography-font-heading",
    category: "typography",
    property: "font-family",
    selector: "h1, h2, h3",
    operator: "regex",
    expected: /^system-ui/i,
    severity: "warning",
    description: "Headings should use system-ui font family",
  },
  {
    id: "typography-size-h1",
    category: "typography",
    property: "font-size",
    selector: "h1",
    operator: "regex",
    expected: /2[0-9]\.?[0-9]?px/,
    severity: "error",
    description: "H1 should be approximately 28-30px",
  },
  {
    id: "typography-size-body",
    category: "typography",
    property: "font-size",
    selector: "p, li, span:not(.icon)",
    operator: "regex",
    expected: /1[46]px/,
    tolerance: 2,
    severity: "warning",
    description: "Body text should be 14-16px",
  },

  // ─── Spacing ───
  {
    id: "spacing-section-padding",
    category: "spacing",
    property: "padding",
    selector: "main, section, .container",
    operator: "exists",
    expected: undefined,
    severity: "warning",
    description: "Section containers should have padding defined",
  },
  {
    id: "spacing-gap-grid",
    category: "spacing",
    property: "gap",
    selector: ".grid, [class~='grid'], [class~='flex']",
    operator: "exists",
    expected: undefined,
    severity: "info",
    description: "Grid and flex containers should have gap defined",
  },

  // ─── Border Radius ───
  {
    id: "radius-button",
    category: "border-radius",
    property: "border-radius",
    selector: "button, [role='button'], .btn, a[class*='btn']",
    operator: "exists",
    expected: undefined,
    severity: "info",
    description: "Buttons should have border-radius defined",
  },
  {
    id: "radius-card",
    category: "border-radius",
    property: "border-radius",
    selector: ".card, [class*='card'], article",
    operator: "regex",
    expected: /^(?:4|8)px$/,
    severity: "warning",
    description: "Cards should use 4px or 8px border-radius",
  },
  {
    id: "radius-input",
    category: "border-radius",
    property: "border-radius",
    selector: "input, select, textarea",
    operator: "regex",
    expected: /^(?:4|6)px$/,
    severity: "warning",
    description: "Inputs should use 4px or 6px border-radius",
  },

  // ─── Colors ───
  {
    id: "colors-text-contrast",
    category: "colors",
    property: "color",
    selector: "body, p, span, li",
    operator: "regex",
    expected: /^rgba?\(/,
    severity: "error",
    description: "Body text should have an explicit color",
  },
  {
    id: "colors-bg-defined",
    category: "colors",
    property: "background-color",
    selector: "body, main",
    operator: "regex",
    expected: /^rgba?\(|^#[0-9a-fA-F]{3,8}$/,
    severity: "info",
    description: "Page background should have an explicit color",
  },
]
