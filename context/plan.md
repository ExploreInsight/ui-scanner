# Plan

## Phase 1 — MVP

Plasmo extension: scan a page, audit styles against rules, generate report.

Build sequentially — each step depends on the one before.

**Spec**: `context/features/phase-1-mvp-spec.md`

### Step 1: Scaffold

Scaffold a new Plasmo project with TypeScript + Tailwind.

**Output**: Working `plasmo dev` build, popup opens on click.

### Step 2: Rule Engine

Implement the core rule engine — pure TypeScript, no browser APIs.

- `src/rules/types.ts` — `DesignRule`, `DriftReport`, `DriftResult`, `RuleCategory`
- `src/rules/compare.ts` — Comparison strategies (exact, regex, tolerance)
- `src/rules/evaluate-rules.ts` — Core evaluation: pure function `(rules, styles) => DriftReport`
- `src/rules/default-rules.ts` — Set of default design rules (typography, spacing, radius, colors)
- `src/rules/index.ts` — Public API exports

### Step 3: DOM Extraction

Content script that extracts DOM styles from the current page.

- `src/content/types.ts` — `ExtractedStyles`, `ElementStyles`
- `src/content/dom-extractor.ts` — Traverse DOM, query selectors, `getComputedStyle()`
- `src/content/index.ts` — Plasmo content script entry, handles messaging

### Step 4: Report Generation

Transform `DriftReport` into formatted output.

- `src/report/types.ts` — `ReportContext`, `ReportFormatter`, `GroupedViolations`
- `src/report/format-raw.ts` — Raw JSON output
- `src/report/format-markdown.ts` — Human-readable markdown
- `src/report/format-prompt.ts` — AI-ready prompt
- `src/report/clipboard.ts` — Copy-to-clipboard helper
- `src/report/index.ts` — Public API exports

### Step 5: Popup UI

The extension popup that ties everything together.

- `src/popup/index.tsx` — Popup entry, scan button + results view
- Scan flow: Click → message content script → get styles → evaluate rules → format report → show in popup

### Step 6: Storage + Polish

- `src/storage/` — Chrome Storage read/write for rule overrides
- Error handling, loading states, empty states
- Build and test end-to-end
