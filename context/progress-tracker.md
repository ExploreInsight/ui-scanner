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

## In Progress

_None_

## Next Up

- Phase 2 — user-configurable rules via uploaded config file. Spec written: [phase-2-spec.md](features/phase-2-spec.md).
  - Settings ⚙ button in popup header → opens options page
  - File upload (JSON / Markdown / .properties) → parsed → saved to Chrome Storage
  - Saved rules replace `DEFAULT_RULES` when present; fallback to defaults otherwise
  - Reset button clears storage
- Implement per spec, in this order:
  1. `storage/index.ts` — add `loadActiveRules`, `saveUserRules`, `clearUserRules`
  2. `popup/index.tsx` — settings icon button + load active rules in handleScan
  3. `options/parse-rules.ts` + format parsers
  4. `options/validate-rules.ts`
  5. `options/index.tsx` — UI
- Verify with round-trip test: upload JSON → save → reload → Scan uses user rules → Reset → falls back to defaults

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
