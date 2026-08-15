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

## Phase 2 — User-Configurable Rules

User-uploadable rule files (JSON / Markdown / .properties) that replace bundled defaults.

**Spec**: `context/features/phase-2-spec.md`

## V2 — React-Aware Guardrail Audit

**Spec**: `context/features/v2-react-aware-guardrail-audit-spec.md`

### V2.0 — Baseline Hardening

Typecheck, test setup, fix broken imports uncovered by tsc, fixture HTML for future scanner tests. Verifies V1 still builds and scans.

### V2.1 — Move Evaluation Into Content Scanner

Rule evaluation moves from the popup to the content script so it runs while the real DOM is live. Adds a wire-format helper pair (`ruleToWire` / `wireToRule`) because `chrome.tabs.sendMessage` uses structured clone which drops RegExp instances.

### V2.2 — Stable Element Identity

Every finding points to one exact DOM element via `ElementIdentity` (scanId, tagName, cssPath, id, classes, textPreview, bounds). Temporary `data-ui-audit-scan-id` attribute is attached per element and always cleared in `finally`. CSS path generator prefers `#id`, falls back to `:nth-of-type(n)` only when sibling count > 1, always walks the full path.

### V2.3 — Rule Schema V2

Replace V1 string-guessing with explicit `operator` field. Five comparators (`exact`, `regex`, `range`, `oneOf`, `exists`) behind a registry. Style normalizer (longhand spacing, color, px parsing). V1 → V2 migration that infers operator from expected shape. Idempotent.

### V2.4 — React Bridge Spike

Prove `react-grab/primitives` can produce stable source context for DOM elements via an adapter. Build `@ui-scanner/react-bridge` package and a Vite React fixture app with `PageHeader`, `ProductCard`, `PrimaryButton` (intentional violations). Bridge is dev-only, opt-in via `import.meta.env.DEV`.

### V2.5 — Full Source Mapping Integration

`@ui-scanner/bridge-protocol` package (channel, message types, validators, `SourceContext`). `SourceBridgeClient` (extension side) sends batched `SOURCE_MAPPING_REQUEST` envelopes via `window.postMessage` with timeout + max-IDs cap. `react-bridge` page-side listener responds with serialized `SourceContext`. Bridge absent / timeout / error all fall back to `unavailable` — scan never fails because of source mapping.

### V2.6 — Report + Popup Improvements

Group by component / file / rule id. Source-aware card layout (component name + path above violation). Duplicate violation count. Source resolution status badge. Three copy buttons (raw / markdown / coding-agent prompt) updated to include source context for each finding.

### V2.7 — Final Verification

Eight acceptance scenarios verified by automated tests + manual fixtures:

1. Static HTML page — `tests/fixtures/static-page.html`
2. Vite React application — `tests/fixtures/react-app/`
3. Next.js dev application — `tests/fixtures/nextjs-fixture/`
4. Page without React bridge — covered by `tests/source-bridge-client.test.ts` (timeout fallback)
5. Page with invalid selectors — covered by `tests/scan-integration.test.ts`
6. Page with many matching elements — covered by `tests/scan-integration.test.ts` (50 elements)
7. Existing V1 uploaded rule files — covered by `tests/scan-integration.test.ts`
8. New V2 rule files — covered by `tests/migrate-rule.test.ts` and existing fixtures

Run `bun run typecheck && bun run test && bun run build` before each phase is marked complete. Update all documentation before V2 is final.

### V2.8 — Architecture Hardening

Branched from `v2` as `fix/v2-architecture-hardening`. Each step was
committed independently and is reviewable on its own:

1. **Data model** — adopt `AuditFinding` / `AuditReport` / `ScanError` per spec §Data Types; introduce `findingId`. Drop `DriftResult` and `DriftReport` entirely.
2. **Stable element identity** — `ScanIdentityRegistry` (WeakMap-backed) replaces per-call `attachScanId`. Preserves and restores any pre-existing `data-ui-audit-scan-id`.
3. **Bridge handshake** — `BRIDGE_HELLO` / `BRIDGE_READY` with `DEFAULT_HANDSHAKE_TIMEOUT_MS = 150 ms`. A 500-finding scan without a bridge completes in well under one second.
4. **Scan pipeline extracted** — `contents/scan-pipeline.ts` (`runScan`) owns the full pipeline; `contents/index.ts` becomes a thin chrome-runtime adapter. Named `ScanError` codes propagate via `report.errors`.
5. **Popup surfaces report.errors** — each named code is rendered with a `[CODE]` badge.
6. **Fixture smoke** — `tests/vite-react-source-mapping.test.ts` exercises the Vite fixture DOM through real `runScan` against a scripted bridge. A structural smoke validates the Next.js bridge-protocol imports.

Run after every step:

```bash
bun run typecheck
bun test
bun run build
```

Update `context/progress-tracker.md` and `context/architecture.md` after every step.
