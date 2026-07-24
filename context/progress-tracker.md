# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

Phase 1 — MVP ✅ **COMPLETE**

**Spec**: [phase-1-mvp-spec.md](features/phase-1-mvp-spec.md)

## Current Goal

Phase 2 — feature spec + implementation.

## Plan

See [plan.md](./plan.md) for the sequential step breakdown.

Phase 1 steps:
1. Scaffold plasmo project ✅
2. Rule engine (types, evaluate, compare, defaults) ✅
3. DOM extraction (content script) ✅
4. Report generation (raw, markdown, prompt, clipboard) ✅
5. Popup UI (glue everything together) ✅
6. Storage + polish ✅ — storage layer done, popup styled with Tailwind, React mounted manually (Plasmo 0.90.5 doesn't auto-mount)

**End-to-end verification (user test on VizFleet):**
- ✅ Scan extracts 250 results, 86 violations, 164 passed across typography/spacing/radius/colors
- ✅ All 3 copy formats render correctly (raw JSON, markdown, AI prompt)
- ✅ Fix applied: scanned tab URL now captured in report (was wrongly defaulting to popup URL)

## Completed

- Project scaffolding (context folder, CLAUDE.md)
- All context files populated
- Phase 1 plan with sequential steps
- Phase 1 MVP spec written
- Code standards updated (import organization, one-thing-per-file)
- Bun project initialized with Plasmo + Tailwind CSS v4
- `src/rules/` — types, compare, evaluate-rules, default-rules, index
- `src/content/` — types, dom-extractor, index (content script)
- `src/report/` — types, format-raw, format-markdown, format-prompt, clipboard, index
- `src/storage/` — index (Chrome Storage read/write)
- `popup/` — index.tsx (full UI), style.css
- `assets/` — icon PNGs generated
- `plasmo.config.ts` — extension manifest config
- **Icon build fix** — Plasmo v0.90.5 on Windows doesn't auto-generate `gen-assets/`. Workaround: pre-copy icons to `.plasmo/gen-assets/` before build. `bun run build` now passes
- **Caveman skill installed** — `.opencode/skills/caveman/SKILL.md` from `JuliusBrussee/caveman` (GitHub). Token-saving communication mode for AI assistant. Levels: lite / full / ultra (Chinese wenyan levels removed). Trigger: `/caveman` or "talk like caveman".
- **Popup styling fix** — Popup was using custom `style.css` with hardcoded hex colors, violating `code-standards.md` ("Tailwind only, no custom CSS files"). Tailwind v4 wasn't actually wired (no `@import "tailwindcss"`). Switched to standalone Tailwind v4 CLI (`@tailwindcss/cli`) — no postcss config needed, avoiding Plasmo/Parcel/jiti `node:module` resolution bug on Windows. `popup/tailwind.src.css` has `@import "tailwindcss"` + body sizing; `bun run tw` pre-compiles to `popup/tailwind.out.css` which `popup/index.tsx` imports. `package.json` scripts (`dev`/`build`/`package`) chain `bun run tw && plasmo ...`. Popup JSX rewritten with Tailwind classes aligned with `ui-context.md` color tokens.
- **React mount fix** — Plasmo 0.90.5 popup bundle was defining the React component but never mounting it — empty `<div id="__plasmo"></div>` rendered in popup.html. Added manual mount in `popup/index.tsx`: dynamic `import("react-dom/client")`, `createRoot(document.getElementById("__plasmo")).render(<IndexPopup />)`, gated on `DOMContentLoaded` if document still loading. Installed `react-dom@19.2.8` (was missing). UI now renders with scan button + 3 copy buttons.

## Phase 2 — User-Configurable Rules (in progress)

- **Branch**: `v1`
- **Spec**: [phase-2-spec.md](features/phase-2-spec.md)
- **Built** on `v1`:
  - `storage/index.ts` — added `loadActiveRules` / `saveUserRules` / `clearUserRules`, types `RuleSet` and `RuleSource`
  - `options/parse-json.ts`, `parse-markdown.ts`, `parse-properties.ts`, `parse-rules.ts` (dispatch)
  - `options/validate-rules.ts` — required fields, enum enforcement, unique id check, `coerceExpected` / `summarizeRules` helpers
  - `options/index.tsx` + `options/tailwind.src.css` — drag/drop + button file input, parse preview, save, reset, source banner, manual react mount
  - `popup/index.tsx` — ⚙ settings icon button → `chrome.runtime.openOptionsPage()`; handleScan now uses `loadActiveRules()` instead of `DEFAULT_RULES`
  - `package.json` — `tw` script now compiles both `popup/` and `options/` Tailwind inputs
  - `examples/form-component-rules.json` — 6 form/control rules
  - `examples/layout-structure-rules.md` — 8 layout/structure rules
  - `examples/README.md` — what each file tests
  - manifest auto-gains `options_ui: { page: options.html, open_in_tab: true }` from Plasmo

## In Progress

_None_

## Next Up

- Verify Phase 2 end-to-end in Chrome with fixed `examples/layout-structure-rules.md`:
  - Open extension popup → ⚙ icon → options page loads in new tab
  - Drop `layout-structure-rules.md` (now with `category` per rule) → 8 valid
  - Save → reports "Saved." → Reset button turns red & active
  - Scan any page → report uses layout rules (8), not defaults (10)
  - Reset → falls back to `DEFAULT_RULES` → Reset button greys out
- Verify compare.ts regex strings fix: drop `form-component-rules.json`, scan, expect
  real pass/fail (e.g., form-submit-padding regex `\d+px` should match real values)
- Once verified, merge `v1` → `main`

## Open Questions

- Minimum set of default rules for MVP — need to define exact typography/spacing/radius/color rules

## Architecture Decisions

- **Local-first**: No backend, no auth, data stays in browser
- **Rule-driven**: Rules are source of truth, AI only assists
- **Feature-based**: Group by feature, not technical role
- **One file per concern**: Rule evaluation, DOM extraction, report formatting separate
- **Sequential build**: Step 1 scaffolds, Step 2 rules (no dep), Step 3 DOM → Step 4 reports → Step 5 UI (wires all together) → Step 6 polish

## Session Notes

- All source files are written — rules engine, content script, report generation, popup UI, storage layer
- Everything follows code standards (import organization, one-thing-per-file, types separated)
- Build blocked on Plasmo icon resolution — likely a Plasmo v0.90.5 quirk on Windows
- When you come back, the fix is probably: put icons in root dir or find the correct assets folder name Plasmo expects on Windows
