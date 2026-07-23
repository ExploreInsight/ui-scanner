# Phase 2 — User-Configurable Rules

## Goal

Let users replace `DEFAULT_RULES` with their own ruleset via an uploaded config file. Saved to Chrome Storage and used on every Scan.

## Out of Scope (deferred)

- Live rule editor inside the popup
- Multiple ruleset profiles / switching per-project
- Rule validation UI beyond parse errors
- Server sync, sharing, marketplace

## User Flow

1. User opens popup → clicks **⚙** settings icon in header (top-right).
2. Extension options page opens.
3. User drags / selects a config file (`.json`, `.md`, `.properties`).
4. File is parsed → preview shown → user clicks **Save**.
5. Valid rules persist to Chrome Storage.
6. Popup reloads → scan uses user rules instead of `DEFAULT_RULES`.
7. **Reset to defaults** button clears storage, falls back to `DEFAULT_RULES`.

## Config File Formats

### JSON (primary)

```json
{
  "rules": [
    {
      "id": "custom-h1-size",
      "category": "typography",
      "property": "font-size",
      "selector": "h1",
      "expected": "24px",
      "tolerance": 2,
      "severity": "error",
      "description": "H1 must be 24px"
    }
  ]
}
```

`expected` may be a string (exact/regex source) or a number. `tolerance` optional (px).

### Markdown

```markdown
# My Rules

## typography

### custom-h1-size
selector: h1
property: font-size
expected: 24px
severity: error
description: H1 must be 24px

### custom-body-color
selector: p
property: color
expected: ^rgb\(
severity: warning
description: Body color must be explicit
```

Parser: extract `### <id>` blocks, read `key: value` lines under each.

### Properties

```properties
rule.custom-h1-size.category=typography
rule.custom-h1-size.property=font-size
rule.custom-h1-size.selector=h1
rule.custom-h1-size.expected=24px
rule.custom-h1-size.severity=error
rule.custom-h1-size.description=H1 must be 24px

rule.custom-body-color.category=colors
rule.custom-body-color.property=color
rule.custom-body-color.selector=p
rule.custom-body-color.expected=^rgb\\(
rule.custom-body-color.severity=warning
rule.custom-body-color.description=Body color must be explicit
```

`expected` with regex special chars is regex-interpreted (`^rgb\(` → `RegExp`).

## Detection & Parsing

File extension picks parser (`.json` → JSON, `.md` → markdown, `.properties` → properties). Mime type fallback only if extension absent.

Parse errors → show in options UI, do not save.

## Validation

Each rule must have: `id`, `category`, `property`, `selector`, `expected`, `severity`.
- `id` must be unique within file.
- `category` ∈ `{typography, spacing, border-radius, colors, component}`.
- `severity` ∈ `{error, warning, info}`.

Invalid rules listed with line/field; valid rules still importable (user chooses).

## Storage Layer

Reuse `storage/index.ts`:

```typescript
const STORAGE_KEYS = {
  RULE_OVERRIDES: "ui-audit-rule-overrides",
} as const

export type RuleSource = "default" | "user"
export interface RuleSet { source: RuleSource; rules: DesignRule[] }

export async function loadActiveRules(): Promise<RuleSet>
// returns user rules if storage has them, else { source: "default", rules: DEFAULT_RULES }

export async function saveUserRules(rules: DesignRule[]): Promise<void>
export async function clearUserRules(): Promise<void>
```

`activeTab` permission stays. No new permissions.

## UI Surfaces

### Popup header — settings button

Right of "UI Audit" title. Gear icon. On click:

```tsx
<button onClick={() => chrome.runtime.openOptionsPage()} aria-label="Settings">⚙</button>
```

Disabled state: none. Styling per `ui-context.md` token reuse (`text-gray-400`, hover `text-blue-400`).

### Options page — `options/index.tsx`

- File picker (drag/drop + button)
- Parsed preview (rule count + first 5 rules with selector/expected/severity)
- Save button (disabled if 0 valid rules)
- Reset to defaults button (confirms before clearing)
- Last-loaded source banner: `Using your rules (12)` or `Using default rules`

## Files to TOUCH

| File | Change |
|------|--------|
| `storage/index.ts` | Add `loadActiveRules`, `saveUserRules`, `clearUserRules`. Re-export type `RuleSet`. |
| `popup/index.tsx` | Add settings icon button in header. Load active rules in `handleScan` (replace `DEFAULT_RULES`). |
| `popup/tailwind.src.css` | No changes (existing tokens suffice). |
| `progress-tracker.md` | Log Phase 2 progress. |

## Files to CREATE

| File | Purpose |
|------|---------|
| `options/index.tsx` | Options page (Plasmo auto-detects → adds `options_ui` to manifest). |
| `options/parse-rules.ts` | Detect format + dispatch to JSON / markdown / properties parsers. Returns `{ rules, errors }`. |
| `options/parse-json.ts` | JSON parser. |
| `options/parse-markdown.ts` | Markdown parser. |
| `options/parse-properties.ts` | Properties parser. |
| `options/validate-rules.ts` | Per-rule validation (required fields, enums, uniqueness). |
| `options/file-picker.tsx` | Drag/drop + button file input component. |
| `options/rule-preview.tsx` | First-N rules summary list. |
| `options/index.module.css` | If non-Tailwind reset is needed; else skip. |
| `context/features/phase-2-spec.md` | This file. |

## Files NOT to touch

| File | Why |
|------|-----|
| `rules/default-rules.ts` | Kept as fallback. Untouched. |
| `rules/evaluate-rules.ts` | Pure function over `DesignRule[]`. No change. |
| `rules/compare.ts` | Pure compare. No change. |
| `rules/types.ts` | `DesignRule` already supports all needed fields. |
| `rules/index.ts` | No change. |
| `contents/*.ts` | Content scripts are rule-agnostic. |
| `report/*.ts` | Formatters are rule-agnostic. |
| `plasmo.config.ts` | `options/` folder is auto-discovered; manifest gets `options_ui` automatically. No new permissions needed. |
| `tailwind.out.css` / `popup/style.css` | Existing tokens are sufficient. |

## Manifest impact

Plasmo auto-adds to manifest on build:

```json
"options_ui": { "page": "options.html", "open_in_tab": true }
```

No code change needed in `plasmo.config.ts`. Permissions stay `["activeTab", "storage"]`.

## Acceptance Criteria

1. Clicking ⚙ in popup opens the options page in a new tab.
2. Uploading a valid JSON / Markdown / properties file shows preview + enables Save.
3. Save persists across browser restarts (Chrome Storage `local`).
4. Reset clears storage and popup immediately reverts to `DEFAULT_RULES`.
5. Popup Scan uses saved user rules when present; falls back to `DEFAULT_RULES` when absent.
6. Invalid file shows errors with field name and rule id; Save disabled if 0 valid rules.
7. No regressions: Phase 1 scan + 3 copy buttons still work with default rules.

## Build verification

`bun run build` passes. Options page renders. Round-trip: upload JSON → save → reload extension → Scan → popup scan uses uploaded rules. Reset → Scan falls back to defaults.
