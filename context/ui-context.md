# UI Context

## Extension UI

The extension popup is a compact, utility-focused interface — minimal chrome, maximum information density.

### Scan Trigger

- Single "Scan Page" button in the popup
- Clear visual states: idle, scanning, complete, error
- Results appear inline below the scan button

### Report Viewer

- Collapsible violation groups (by rule category)
- Copy-to-clipboard for AI-ready reports
- Raw drift toggle for debugging

## Design Rules (Source of Truth)

Design rules are the core of the extension — they define what to check. Rules are authored in TypeScript as typed objects, stored in `src/rules/`.

### Rule Categories

| Category       | Example Checks                        |
| -------------- | ------------------------------------- |
| Typography     | font-family, font-size, line-height   |
| Spacing        | margin, padding, gap                  |
| Border Radius  | border-radius values                  |
| Colors         | background, text, border colors       |
| Component      | Component-specific rules (cards, buttons, inputs) |

### Rule Schema

```typescript
interface DesignRule {
  id: string;
  category: RuleCategory;
  property: string;         // CSS property to check
  selector: string;         // CSS selector to target
  expected: string | RegExp; // Expected computed value or pattern
  tolerance?: number;       // Allowed deviation (px)
  severity: "error" | "warning" | "info";
  description: string;      // Human-readable description
}
```

### Rule Storage

- Rules live in `src/rules/` as TypeScript modules
- User overrides stored in Chrome Storage
- Rules are loaded at scan time, never hardcoded in UI components

## Color Tokens (Extension UI)

| Role          | Tailwind Class  | Usage                     |
| ------------- | --------------- | ------------------------- |
| Background    | bg-gray-900     | Popup background          |
| Surface       | bg-gray-800     | Card / section background |
| Primary text  | text-gray-100   | Primary labels            |
| Muted text    | text-gray-400   | Secondary info            |
| Accent        | text-blue-400   | Interactive elements      |
| Error         | text-red-400    | Violation indicators      |
| Success       | text-green-400  | Pass indicators           |

## Typography (Extension UI)

| Role       | Font                | Tailwind       |
| ---------- | ------------------- | -------------- |
| UI text    | System sans-serif   | font-sans      |
| Monospace  | System monospace    | font-mono      |
| Code rules | System monospace    | font-mono      |

## Layout Patterns

- **Popup**: Single column, scrollable, max-width 400px
- **Report**: Vertical stack of violation groups
- **Rule editor**: Key-value form layout
