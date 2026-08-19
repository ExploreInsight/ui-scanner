# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

Phase 1 — MVP ✅ **COMPLETE**

**Spec**: [phase-1-mvp-spec.md](features/phase-1-mvp-spec.md)

## Current Goal

V2 — React-Aware Guardrail Audit (branch `v2`)

**Spec**: [v2-react-aware-guardrail-audit-spec.md](features/v2-react-aware-guardrail-audit-spec.md)

## V2 Closure ✅

V2 is the stable scanner/report baseline. Six correctness fixes landed
on top of V2.8 in this branch:

1. Raw / Markdown / Prompt formatters now render RegExp expected
   values as `"/source/flags"` instead of `{}`.
2. `ruleSource` flows from `loadActiveRules()` through
   `chrome.tabs.sendMessage` into the `AuditReport`.
3. `AuditFinding.actual` preserves the raw computed value; the
   comparator sees the normalized form.
4. The Vite fixture test renders `App` server-side and no longer
   depends on a pre-built `dist/index.html`.
5. Default rules tightened: `[class~='flex'/'grid']` instead of
   `[class*='flex'/'grid']`; radius regexes anchored.
6. `compareExact` rejects CSS shorthand on the numeric tolerance
   path.

### Source mapping status

Source mapping via `@ui-scanner/react-bridge` remains in the V2 code
as-is. Whether it actually produces `SourceContext` depends on the
project integrating the bridge (dev-only `import.meta.env.DEV`). On
non-integrated pages every failed finding gets
`{ status: "unavailable" }` and the scan completes normally. The
bridge packages are still private + workspace-only; publishing them
is deferred.

### Architecture deferred to V3

A new project-side source instrumentation approach is planned for V3.
The current `react-grab` adapter is not the long-term direction;
the source-location architecture will be redesigned separately and
will not be documented in this tracker beyond the V3-deferred note
above.

### Verification

| Command           | Result |
| ----------------- | ------ |
| `bun run typecheck` | clean |
| `bun test`        | 261/261 pass (was 240/240 before closure fixes) |
| `bun run build`   | green (Plasmo MV3 + Tailwind) |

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

_V2.8 — Architecture hardening (in progress)._

## V2.8 — Architecture Hardening (this branch) ✅ COMPLETE

Branch: `fix/v2-architecture-hardening` (target: `v2`)

Six clean commits by concern:

1. `feat(v2.8): adopt V2 spec data model + finding identity + named scan errors`
2. `feat(v2.8): stable element identity per scan + preserve/restore attribute`
3. `feat(v2.8): bridge handshake protocol with bounded global timeout`
4. `feat(v2.8): scan pipeline extracted + named ScanError propagation`
5. `feat(v2.8): popup surfaces per-error ScanError entries from report`
6. `test(v2.8): Vite + Next.js source-mapping smoke tests`

### Architectural inconsistencies found

| # | Issue | Where | Fix |
| - | ----- | ----- | --- |
| 1 | `DriftResult`/`DriftReport` (V1 names) instead of `AuditFinding`/`AuditReport` | `rules/types.ts`, downstream modules | Renamed. `DriftResult` is gone. `AuditFinding` gains `findingId` and loses `selector` per spec. |
| 2 | `ruleId` was used as identity for both rule and finding. The V2.7 fix removed the scanId suffix but never introduced a separate `findingId`. | `rules/evaluate-rules.ts` | `findingId = ruleId:scanId` (or `ruleId:no-match:<hash>` for unfindable elements). |
| 3 | React keys depended on `ruleId` alone; many findings of the same rule collided. | `popup/index.tsx` | Keyed on `findingId` directly. |
| 4 | Scanner error was a free `error?: string` field that the popup ignored — failed scans rendered as zero findings. | `contents/types.ts`, `popup/index.tsx` | Replaced with `ScanError { code, message, detail }` union of named codes (`SCAN_FAILED`, `RULE_VALIDATION_FAILED`, `INVALID_SELECTOR`, `BRIDGE_UNAVAILABLE`, `BRIDGE_TIMEOUT`, `SOURCE_MAPPING_FAILED`, `REPORT_FORMAT_FAILED`, `NO_ACTIVE_TAB`, `CONTENT_SCRIPT_MISSING`). |
| 5 | Invalid selectors were silently swallowed inside the extractor — one bad selector meant zero findings for that rule with no error anywhere. | `contents/dom-extractor.ts` | Extractor now returns `errors[]` per selector and stamps `INVALID_SELECTOR` onto `report.errors`. |
| 6 | Bridge absence still took `perBatchTimeoutMs × batches` to declare unavailable. A 500-element scan without a bridge took ~10s in the worst case. | `contents/source-bridge-client.ts` | Added `BRIDGE_HELLO` / `BRIDGE_READY` handshake with `DEFAULT_HANDSHAKE_TIMEOUT_MS = 150`. Verified a 500-id scan with no bridge stays under 1 s. |
| 7 | Each matched element got a fresh scan-id per selector, so an element matching three selectors had its identity rewritten. `data-ui-audit-scan-id` was overwritten blindly and the cleanup `removeAttribute` destroyed any pre-existing value. | `contents/element-identity.ts`, `contents/dom-extractor.ts` | New `ScanIdentityRegistry` keeps `WeakMap<Element, scanId>` per scan and tracks prior attribute values; `clearAll()` restores the prior value if it existed, otherwise removes the attribute. |
| 8 | `evaluateRules` (pure rule module) imported `ExtractedStyles` from `contents/types` — pure module depended on extension-only types. | `rules/evaluate-rules.ts` | Stripped the import. `runScan` in `contents/scan-pipeline.ts` is the only path that bridges DOM and evaluator. |
| 9 | `DriftReport` lacked the spec's `schemaVersion`, `summary`, `viewport`, `ruleSource`, `rulesEvaluated`, `elementsEvaluated` blocks. | `rules/types.ts`, `rules/evaluate-rules.ts` | `AuditReport` now carries all of these. `schemaVersion` is the literal `2`. |
| 10 | Bridge client was constructed inside the chrome-runtime handler — no way to inject it in tests. | `contents/index.ts`, `contents/scan-pipeline.ts` | Split into `contents/scan-pipeline.ts` (testable `runScan` function) and a thin chrome-runtime adapter in `contents/index.ts`. |
| 11 | Scanner never reported errors at the bridge boundary specifically — only the generic `bridgeStatus === "ok"` boolean hid whether a failure was timeout, unavailable, or thrown. | `contents/scan-pipeline.ts` | Errors of each kind propagate as named `ScanError` entries on `report.errors`. |

### Bugs found

* `evaluateOne` always set `actual` from `element.styles[property]`, ignoring the comparator's normalization pipeline. Fixed by reusing `readProperty` for the actual value while preserving the raw pre-normalization string in the record's `actual` for display.
* `applySourcesToFindings` was rewriting `source` on every finding — including passed findings. Now respects `failedOnly` and only stamps failed findings with bridge responses (passed findings keep their baseline `fallbackSourceContext()`).
* `SourceBridgeClient.requestBatch` was setting `bridgeStatus: "unavailable"` on the timeout-resolve path, which was wrong (unavailable means no listener at all; timeout means listener present but slow). Now sets `bridgeStatus: "timeout"`.
* `Comparator` type did not declare `tolerance?: number`, so the call `comparator(actual, expected, rule.tolerance)` inside `evaluateOne` failed TypeScript checks until the call site was reduced to `(actual, expected)`. The dirty worktree had added the third argument; this branch fixes the registry too.

### Root causes

* V2.5/V2.6/V2.7 each grew incrementally without touching `evaluateOne` and `audit-report` shapes, so V1 type names survived alongside V2 plumbing.
* The bridge-protocol package was introduced to provide shared types, but the **client** that consumed it was never moved out of the chrome-runtime handler, which made test coverage of the bridge impossible.
* `runScan` was treated as fire-and-forget — failures produced an empty `DriftReport`, indistinguishable from a successful "no findings" run. The popup only had one error path (catch on `chrome.tabs.sendMessage`) which never handled the report's own shape.
* Cleanup paths were written before any test asserted the inspected page's state. The V2.7 bug postmortem (#3 in progress-tracker) found one symptomatic case but the underlying re-entrancy issue with attribute overwrites wasn't caught.

### Important refactors

* `RunScanInput` / `RunScanResult` / `RunScan` extracted from `contents/index.ts`. The `runScan` function takes `{ selectors, properties, rules, ruleSource? }` plus optional `bridgeClient` and `context`. This is the function every integration test now exercises.
* `ScanIdentityRegistry` replaces the bare `attachScanId` / `clearScanIds` calls in the hot path. Legacy exports remain for narrow back-compat but the recommended path is the registry.
* `applySourcesToFindings` now returns an `ApplySourcesResult` with `resolved/partial/unavailable/error/bridgeError` counters, and the caller is responsible for stamping `report.summary.source*`. Pass-through cases (zero failures) still stamp every finding with a fallback so `report.findings[i].source.status` is always defined.
* `DriftReport` → `AuditReport` rename, plus the addition of `errors: ScanError[]` so a failed scan never appears identical to a successful zero-finding scan.
* The bridge-protocol package gained `BRIDGE_HELLO`, `BRIDGE_READY`, the `BridgeReady` interface, the `BridgeHello` interface, `isBridgeHello` / `isBridgeReady` validators, `DEFAULT_HANDSHAKE_TIMEOUT_MS`, and `BRIDGE_PROTOCOL_VERSION`. Version bumped to 0.2.0.

### Tests added (39 new across 4 files)

* `tests/identity-stability.test.ts` — 10 tests covering `ScanIdentityRegistry`: preserve prior `data-ui-audit-scan-id`, remove when no prior, stable id across selectors, dedup within a scan.
* `tests/scan-errors.test.ts` — 6 tests covering invalid selector → `INVALID_SELECTOR`, success with zero failures, simulated extraction crash, bridge unavailable, partial bridge response, rule grouping using real evaluator output.
* `tests/source-bridge-client.test.ts` — 10 tests covering handshake first, bounded handshake timeout independent of batch timeout, post-handshake batching, dedup, request id mismatch is ignored, large id set bounded by handshake not per-batch.
* `tests/vite-react-source-mapping.test.ts` — 4 tests covering the Vite fixture happy-dom render, full scan → bridge round-trip with a `ScriptedBridge`, Next.js fixture structural smoke.

`bun run typecheck` is clean. `bun test` passes **205/205**. `bun run build` (plasmo + tailwind) compiles the extension with no new warnings beyond the pre-existing "no icon found".

### Verification status

| Command | Result |
| ------- | ------ |
| `bun run typecheck` | clean |
| `bun test` | 205/205 pass (up from V2.7's 172) |
| `bun run build` | green (plasmo MV3 + tailwind) |

### Spec deviations

* **None mandated by the spec** were introduced. The V2 spec (context/features/v2-react-aware-guardrail-audit-spec.md) was treated as the source of truth.
* One **aliasing** decision: `SourceContext` is imported both from `@ui-scanner/bridge-protocol` and from `source-mapping/types.ts`. The latter re-exports from the bridge-protocol package to keep `applySourcesToFindings` and friends reachable without callers depending on the bridge package directly.
* `tolerance` semantics for `exact` comparator follow the V2.7 dirty fix (numeric differences within `tolerance`; non-numeric fall back to string equality). The spec didn't pin tolerance for `exact`; this is the smallest deterministic interpretation.

### Remaining V2 limitations

* End-to-end React source mapping still depends on `react-grab@0.1.50` resolving a Fiber for the matched node. The bridge package is the adapter; if `react-grab` returns a Fiber, `getSourceContext` resolves it; otherwise it returns `{ status: "unavailable" }` (or `{ status: "error" }` if it throws). Verified at the bridge-protocol level but not in a real browser against a real React app — that requires manual Chrome load.
* The `Vue`, `Svelte`, and other-framework adapters are out of V2 scope.
* `findElementInReactTree` is exposed but currently unused by the popup. Future iterations can use it for source-status pre-rendering.
* Plasmo manifest still uses `activeTab` + `storage`; no new permissions required.

### Release / publishability status (NOT done in V2.8)

* `@ui-scanner/bridge-protocol` (packages/bridge-protocol/package.json) has
  `"private": true` and `"main": "./src/index.ts"`. It is published nowhere
  and is consumed only via the Bun workspace symlink. A real release would
  require: removing `private`, building to `dist/`, pointing `main` and
  `types` at compiled output, and publishing to npm under
  `@ui-scanner/bridge-protocol`.
* `@ui-scanner/react-bridge` (packages/react-bridge/package.json) has
  `"private": true`. The spec calls this a development npm package that a
  user's React project imports (e.g. `npm install --save-dev
  @ui-scanner/react-bridge`). That install path is not available until
  the package is published to a registry. Internal-only monorepo
  consumption via `workspace:*` is the only path that works today.
* No `dist/` build step exists for either package. Both export raw
  `.ts` files; consumers must run TypeScript themselves. A real release
  needs a `tsup` / `tsc` build that emits CJS + ESM + `.d.ts`.
* React Grab is pinned at `0.1.50` (no `^`). Fine for now; future
  upgrades will require re-running the bridge spike to confirm Fiber
  resolution still works.

This is a known gap. The architecture is in place — the bridge
client, the protocol package, and the page-side listener are all
implemented and tested. They are not yet packaged for external
consumption.

### Browser verification status (NOT done in V2.8)

* **Vite React fixture** (`tests/fixtures/react-app/`): happy-dom render
  + scripted bridge round-trip is tested in
  `tests/vite-react-source-mapping.test.ts`. **This is not a real
  browser test.** A full verification requires building the extension
  with `bun run build` and loading the unpacked `.plasmo/build/chrome-mv3`
  into Chrome against the running Vite dev server. The fixture is
  ready; the manual verification step is documented but not
  automated.
* **Next.js fixture** (`tests/fixtures/nextjs-fixture/`): only a
  structural smoke that asserts the bridge-protocol package exports
  the right constants. **This is not a real browser test.** Next.js
  dev does not run under the same Bun workspace; the V2 spec's
  acceptance scenario "Next.js dev application" has not been
  executed against a live Next.js app.
* **No CI step** exists that exercises the extension in a real
  browser via Playwright/Puppeteer. V2 spec's acceptance scenarios
  1, 2, 3, and 6 are partially covered; scenarios 4–8 are covered at
  the unit / module level only.

The PR description and progress-tracker must NOT claim the V2
React/Next verification is complete. It is not.

## V2.8 Post-Hardening Fixes ✅ COMPLETE

Four follow-up fixes pushed to the existing branch after review:

### Fix A — Real global bridge deadline + concurrent batch dispatch

V2.8's bridge handshake only bounded the handshake phase. After
`BRIDGE_READY`, source-mapping batches ran sequentially with
`await this.requestBatch(batch)`, each with its own per-batch
timeout. So a 500-element scan against a hanging bridge could still
take ~10 seconds (500 / 100 × 2 s).

* After handshake succeeds, all batches dispatch **concurrently**
  via `Promise.race` against a single `sourceBudgetMs` deadline
  (default `max(perBatchTimeoutMs × 5, perBatchTimeoutMs)`).
* Per-batch timeouts still fill their own unresolved ids.
* If the global deadline fires, the client marks
  `bridgeStatus='timeout'`. Already-resolved mappings from finished
  batches **stay**. Late batch responses after the deadline are
  discarded.
* New test `'READY then bridge hangs: global deadline preserves
  partial mappings'` locks the contract.

### Fix B — Preserve partial resolved source mappings on later timeout

The V2.8 scan pipeline applied the bridge response, computed the
summary, then — if `bridgeStatus !== 'ok'` — looped over every failed
finding and overwrote its `source` with `fallbackSourceContext()`.
That destroyed partial results: batch 1 could resolve real React
sources, batch 2 could time out, and batch 1's resolved mappings
were silently erased while the summary still claimed them.

* `applySourcesToFindings` gains `preserveExisting`: when set, a
  finding whose source is already `resolved` / `partial` / `error`
  keeps it.
* `scan-pipeline` no longer overwrites sources after a timeout. It
  recomputes `summary.source*` from the **final** source states so
  summary counts cannot disagree with the per-card source.
* New test `'partial resolved mappings survive a later timeout'`
  locks the contract.

### Fix C — Separate invalid-selector errors from valid no-match findings

`dom-extractor` caught an invalid selector, recorded it as
`INVALID_SELECTOR`, and then also pushed `{ selector, elements: [] }`
into the extracted list. `evaluateRules()` interpreted the empty
element array as a normal "no matching elements" violation, so a
broken selector produced BOTH a scanner/config error AND a design
violation, inflating failed counts.

* `extractStyles` now returns `invalidSelectors: Set<string>` and
  `emptySelectors: Set<string>` separately. Invalid selectors are
  *filtered out* before evaluation. Empty-match selectors still
  produce the normal no-match finding.
* New test `'syntactically invalid selector → INVALID_SELECTOR
  error AND no design finding'` verifies the distinction.
* Old misleading test that used `.missing` (a valid selector) is
  renamed and corrected.

### Fix D — Per-scan getComputedStyle cache

Spec §Performance Rules requires "cache getComputedStyle() per
element during one scan". V2.8 called `window.getComputedStyle(el)`
inside the selector loop without caching. With stable scan identity
fixed in V2.8, this was the next performance gap: one DOM element
matching five selectors would force five `getComputedStyle` reads.

* `dom-extractor` now owns a per-call `StyleCache` (WeakMap-keyed).
  Every element is read exactly once per scan.
* `uniqueStyleReads` is reported on the extraction result so tests
  can verify.
* New tests `'same element matched by multiple selectors reads
  getComputedStyle once'` and `'style cache does not leak across
  scans'` lock the contract.

`bun run typecheck` clean. `bun test` **210/210**. `bun run build`
green.

## V2.7 — Unit-Level Test Pass ✅ (browser verification NOT done)

**Scope of "complete" at V2.7**: V2.7 is "complete" only in the sense
that the unit-level test suite passes and the extension builds. It is
**not** "complete" against the V2 spec's acceptance scenarios, which
require browser-side verification that has never been executed.

**Acceptance scenarios** (V2 spec §20):

| # | Scenario                              | Coverage status at V2.7                                                   |
| - | ------------------------------------- | -------------------------------------------------------------------------- |
| 1 | Static HTML page                      | Unit-level (`tests/scan-integration.test.ts`) — NOT in browser              |
| 2 | Vite React application                | Fixture built; happy-dom scripted-bridge smoke only — NOT in real browser  |
| 3 | Next.js dev application               | **NOT verified.** Fixture is structural. Next.js never started.            |
| 4 | Page without React bridge             | Unit-level (handshake timeout) — NOT in browser                            |
| 5 | Page with invalid selectors           | Unit-level — NOT in browser                                                 |
| 6 | Page with many matching elements      | Unit-level (50 elements) — NOT in browser                                  |
| 7 | Existing V1 uploaded rule files       | Unit-level (migration tests) — NOT in browser                              |
| 8 | New V2 rule files                     | Unit-level — NOT in browser                                                 |

The "Final Verification ✅ COMPLETE" heading used to mark this phase
was misleading. The unit-level coverage is real; the browser-level
verification was never done. That gap is acknowledged here.

**Final acceptance criteria** (V2 spec §20, honest status):

1. ⚠ User opens a React dev page → Scan (NOT browser-verified)
2. ⚠ One click returns violations (NOT browser-verified)
3. ⚠ Page checked against active guardrails (NOT browser-verified)
4. ✅ Every finding has accurate DOM identity (ElementIdentity) — unit-level
5. ⚠ React findings include component + source info when bridge present (NOT browser-verified against real react-grab)
6. ✅ Non-React findings still work (source = unavailable) — unit-level
7. ✅ Missing React bridge does not break scanning — unit-level
8. ✅ Existing V1 rules remain usable — unit-level
9. ✅ Reports generated without AI (pure formatters) — unit-level
10. ✅ User can copy raw / markdown / coding-agent prompt — unit-level
11. ✅ Typecheck + tests + build all pass
12. ⚠ Context documentation matches implementation — partially; V2.8 found several discrepancies that this branch corrects

V2 is **not** complete in the sense the spec requires. V2 is
"unit-test green and buildable". Browser verification is the open
gap.

## V2.6 — Report + Popup Improvements ✅ COMPLETE

What landed:

**Grouping** (`report/group-findings.ts`):
- `groupFailedFindings(report, groupBy)` — by `component`, `file`, or `rule`
- Sorts groups by status (`resolved` → `partial` → `error` →
  `unavailable` → `no-source`)
- Each group carries componentName, filePath, lineNumber,
  status, and the findings in that group
- `countDuplicatesByRule(report)` — top-duplicates list,
  sorted descending
- `summarizeSourceResolution(report)` — total / resolved /
  partial / unavailable / error counts (skips passed findings,
  treats missing source as `unavailable`)

**Markdown** (`report/format-markdown.ts`):
- Top-level summary: counts + source-mapping breakdown
- "Findings by source" — grouped by file, shows
  `Component — /path:line — N violation(s)` heading per group
- Each finding: rule id, property, expected, actual, severity,
  element cssPath
- "Findings by category" — secondary grouping, kept so
  individual findings are never hidden

**Coding-agent prompt** (`report/format-prompt.ts`):
- Header instructs the agent to fix source files (not the report)
- Project name when supplied
- Source location shown as `Component @ /path:line` (or
  `(unknown file)` when missing)
- Per finding: Property, Expected, Actual, Severity, Selector,
  `Fix:` instruction

**Popup** (`popup/index.tsx`):
- Group toggle: Component / File / Rule
- Source-mapping badge row (resolved, partial, unavailable, error)
- Top-duplicates callout when any rule fails > 1× (`ruleId ×N`)
- Each finding rendered inside a `FindingGroup` card showing
  source location as the heading
- `FindingCard` displays the element cssPath as the
  selector line, with severity badge and expected/actual
- "Copy Raw" / "Copy Markdown" / "Copy Coding Agent" — three
  copy buttons; the third label clarifies the destination

**Bug fix** (`options/validate-rules.ts`):
- The V2.3 `validateRules` had a regression where `seenIds`
  was populated BEFORE the migration check, so the
  `!seenIds.has(id)` guard always excluded valid first-occurrence
  rules. Moved `seenIds.add(id)` to the migration-add branch.
  Now duplicate ids still error but valid first occurrences are
  included.

Tests added (172 total, all pass):

- `tests/group-findings.test.ts` (9) — grouping by each
  dimension, only-failed filter, sort-by-status, duplicate
  counts, source resolution summary
- `tests/format-sources.test.ts` (6) — markdown includes
  source location, summary block, `(no source)` fallback,
  multiple-per-source grouping; prompt includes component,
  file:line, `Fix:` lines, `(unknown file)` fallback

Verification: `bun run check` — typecheck clean,
**172/172 tests pass**, plasmo build green.

## V2.5 — Full Source Mapping Integration ✅ COMPLETE

What landed:

**Bridge protocol package** (`packages/bridge-protocol/`):
- `BRIDGE_CHANNEL = "UI_SCANNER"` constant
- `SOURCE_MAPPING_REQUEST` / `SOURCE_MAPPING_RESPONSE` message type constants
- `SourceMappingRequest`, `SourceMappingResponse` interfaces
- `SourceContext` + `SourceStatus` — single source of truth, imported
  by `rules/types.ts` (type-only), `contents/source-bridge-client.ts`,
  and `packages/react-bridge/src/{react-grab-mapper,message-listener}.ts`
- Validators: `isSourceMappingRequest`, `isSourceMappingResponse(expectedRequestId)`
- `fallbackSourceContext()` — returns `{ status: "unavailable" }`
- `MAX_ELEMENT_IDS_PER_REQUEST = 100`, `DEFAULT_REQUEST_TIMEOUT_MS = 2000`

**Source bridge client** (`contents/source-bridge-client.ts`):
- `SourceBridgeClient` class with `requestSources(elementIds)` returning
  `{ sources: Map<string, SourceContext>, timedOut: boolean }`
- Auto-dedupes input ids
- Auto-batches into `maxIdsPerRequest` chunks (default 100)
- Sequential batches (waits for response before sending next)
- Per-batch timeout (default 2s) — on timeout fills missing ids with
  `unavailable` and resolves with `timedOut: true`
- Listener filters by `requestId` so multiple concurrent requests are safe
- Uses `window.postMessage(msg, "*")` to bridge the isolated / page worlds

**Source mapping helpers** (`source-mapping/`):
- `index.ts`:
  - `applySourcesToFindings(findings, sourcesMap)` — sets each
    finding's `source` field by scanId, falls back to
    `unavailable` for missing ids or no identity
  - `collectFailedScanIds(findings)` — only failed findings with
    element identity contribute scan ids
- `types.ts` — re-exports `SourceContext`, `SourceStatus`,
  `SourceBridgeClient` types for ergonomics

**Page-side listener** (`packages/react-bridge/src/message-listener.ts`):
- `startMessageListener()` registers a `message` listener that
  validates incoming envelopes via `isSourceMappingRequest`
- For each scanId, queries `document.querySelector('[data-ui-audit-scan-id="..."]')`
- Calls `getSourceContext(el)` or `fallbackSourceContext()` if element not found
- Responds via `window.postMessage` with the same `requestId`
- `ensureMessageListenerStarted()` is idempotent; module auto-starts
  the listener when imported (page-side init)

**Updated bridge exports** (`packages/react-bridge/src/index.ts`):
- Re-exports `getSourceContext`, `isElementInReactTree`
- Re-exports `startMessageListener`, `ensureMessageListenerStarted`
- Re-exports types from `@ui-scanner/bridge-protocol`
- Old `src/types.ts` deleted — `SourceContext` now lives in the
  protocol package only

**Updated content scan flow** (`contents/index.ts`):
- `runScanPage` is now async
- After `evaluateRules` returns, `collectFailedScanIds` collects
  the failed element scan ids
- `SourceBridgeClient.requestSources(failedIds)` is awaited
  (best-effort — failures fall through to `unavailable`)
- `applySourcesToFindings` mutates the report's results with
  source mappings
- `clearScanIds(scannedElements)` still runs in `finally` — temp
  attributes are removed regardless of bridge success
- `sendResponse` now invoked inside `.then().finally()` instead of
  inline — keeps the extension's `onMessage` return-true semantics

**Updated types** (`rules/types.ts`):
- `DriftResult.source: SourceContext | null`
- `SourceContext` imported from `@ui-scanner/bridge-protocol`
  (type-only)

**Updated evaluator** (`rules/evaluate-rules.ts`):
- Initializes `source: null` for both no-match and matched findings
- Source attachment happens later in the scan pipeline (via bridge)

**Updated popup** (`popup/index.tsx`):
- Renders `result.source.componentName` + `filePath:lineNumber` in
  purple/gray when source status is not `unavailable`
- Falls back to existing element/cssPath display when no source

**Workspace setup**:
- `@ui-scanner/bridge-protocol` added to root `dependencies`
- `@ui-scanner/react-bridge` `dependencies` updated to include it
- Bun workspace symlinks both packages into root `node_modules`

**Tests added** (150 total, all pass):

- `tests/bridge-protocol.test.ts` (12) — channel + constants,
  fallback, validators (positive + negative cases for every
  field), response `requestId` matching
- `tests/source-bridge-client.test.ts` (6) — single batch,
  deduplication, batching across `maxIdsPerRequest`, timeout
  fills `unavailable`, wrong-`requestId` ignored, empty input
- `tests/source-mapping.test.ts` (7) — `collectFailedScanIds`
  skips passed findings and missing identity; `applySourcesToFindings`
  attaches by scanId, falls back when missing, falls back for
  no-identity findings
- `tests/evaluate-rules.test.ts` unchanged — `source: null`
  baseline verified through existing tests
- `tests/react-bridge.test.ts` updated — `SourceContext` import
  now from `@ui-scanner/bridge-protocol`

Verification:

- `bun run typecheck` ✅
- `cd packages/bridge-protocol && bun run typecheck` ✅
- `cd packages/react-bridge && bun run typecheck` ✅
- `bun run test` ✅ — **150/150**
- `bun run build` ✅ — popup, options, content scripts, manifest
  all build; `data-ui-audit-scan-id` lifecycle preserved

Acceptance:
- One click returns violations with source context (when bridge
  is present in the page)
- Bridge absence: `requestSources` times out, all findings get
  `unavailable` — scan completes normally
- Bridge timeout: same as absence (timed out flag set, all
  findings filled with `unavailable`)
- Source mapping errors visible but non-fatal — caught by
  bridge adapter's try/catch and surfaced via
  `status: "error"` + `errorMessage`

## V2.4 — React Bridge Spike ✅ COMPLETE

What landed:

**Bridge package** (`packages/react-bridge/`):
- `package.json` — depends on `react-grab@0.1.50`, peer dep on
  React ≥ 17 (optional)
- `tsconfig.json` — separate config, ESNext + DOM, jsx react-jsx
- `src/types.ts` — `SourceContext`, `SourceStatus`
- `src/react-grab-mapper.ts` — `getSourceContext(el)` wraps
  `getElementContext` + `isElementGrabbable` from
  `react-grab/primitives`. Returns `resolved` when both name +
  filePath are present, `partial` when only one, `unavailable`
  when not grabbable or both missing, `error` on throw. Never
  forwards Fiber / internals — only the serializable
  `SourceContext` shape.
- `src/index.ts` — public API. Message-listener types for V2.5
  reserved but not wired yet.
- `README.md` — manual verification steps + limitations

**Fixture app** (`tests/fixtures/react-app/`):
- Vite + React 19 + TypeScript
- Components: `PageHeader`, `ProductCard`, `PrimaryButton` in
  separate files
- 3 intentional guardrail violations (PageHeader h1 14px,
  ProductCard padding 12px, PrimaryButton height 36px)
- `main.tsx` initialises `@ui-scanner/react-bridge` only in DEV
  and exposes it on `window.__uiScannerBridge` for manual probes
- Build verified: `vite build` produces 194KB JS bundle in
  `dist/`

**Workspace setup**:
- Root `package.json` now declares `workspaces: ["packages/*",
  "tests/fixtures/react-app"]` so the fixture consumes
  `@ui-scanner/react-bridge` via `workspace:*`
- `tests/fixtures/react-app/package.json` updated accordingly
- `.gitignore` excludes `tests/fixtures/react-app/dist/` and
  per-workspace lockfiles
- Root `tsconfig.json` excludes `packages/` and
  `tests/fixtures/react-app/` (each has its own tsconfig)

**Tests added** (123 total, all pass):

- `tests/react-bridge.test.ts` (10) — adapter logic with mocked
  react-grab primitives:
  - resolved when both componentName + filePath
  - partial when only one
  - unavailable when not grabbable OR both missing
  - error when getElementContext throws
  - stack string parsed into trimmed non-empty lines
  - lineNumber/columnNumber omitted when null
  - isElementInReactTree wrapper
- `tests/react-bridge-integration.test.ts` (2) — loads the
  built fixture HTML in happy-dom, asserts bridge adapter
  returns one of the four valid statuses. Documents that the
  full happy-dom + bundled JS execution path is deferred
  to V2.5 / manual browser verification.

Verification:

- `bun run typecheck` (root) ✅
- `cd packages/react-bridge && bun run typecheck` ✅
- `cd tests/fixtures/react-app && bun run build` ✅ (3.7s,
  32 modules)
- `bun run test` ✅ — 123/123
- `bun run build` (extension) ✅ — manifest, popup, options
  all unchanged

Limitations documented (in package README + spike decision):
- `react-grab/primitives` depends on `bippy` (React internals).
  Source locations are available in the npm-published build
  when the React component stack is preserved.
- Adapter boundary works: react-grab types never leak into
  core scanner.
- Bridge is dev-only (init gated on `import.meta.env.DEV`).
- No automatic instrumentation — user opts in by importing
  during dev.
- Full end-to-end probe (React-rendered DOM + bridge) requires
  a real browser. Documented as manual step.

## V2.3 — Rule Schema V2 ✅ COMPLETE

What landed:

**Comparators** (`rules/comparators/`):
- `exact.ts` — string/number equality
- `regex.ts` — RegExp or regex-source match (handles flags)
- `range.ts` — `{ min, max }` numeric (px-aware, also reads raw numbers)
- `one-of.ts` — `string[]` membership
- `exists.ts` — non-null and non-empty

Each comparator returns `{ passed, reason? }`. Pure functions, no DOM, no formatting.

**Registry** (`rules/comparator-registry.ts`):
- `getComparator(operator)` lookup
- `isRuleOperator(value)` guard
- `RULE_OPERATORS` enum list

**Normalizer** (`rules/normalize.ts`):
- `trimValue`, `parsePx`
- `expandSpacingShorthand` — `"8px 16px"` → 4 sides
- `normalizeColor` — rgb/rgba/named/hex → lowercase hex
- `normalizeFontWeight` — `bold` → `700`
- `normalizeProperty(property, value)` — top-level
- `readProperty(styles, property)` — pipeline for evaluator

**Migration** (`rules/migrate-rule.ts`):
- `RULE_SCHEMA_VERSION = 2`
- `migrateRule(input)` → `{ rule, migrated, notes }`
  - V2 passthrough (already has `operator`)
  - V1 inference: RegExp → regex, regex-like string → regex, else → exact. `expected` coerced to string.
  - Filters invalid rules (returns null)
- `migrateRules(inputs)` array helper
- Idempotent: V2 rules unchanged.

**Evaluator** (`rules/evaluate-rules.ts`):
- Now dispatches via `getComparator(rule.operator)`
- Calls `readProperty(element, rule.property)` for normalization
- `serializeExpected(expected)` handles all V2 shapes (string, number, RegExp, array, object)
- Unknown operator → failed finding (defensive)

**Types** (`rules/types.ts`):
- `RuleOperator = "exact" | "regex" | "range" | "oneOf" | "exists"`
- `RuleSeverity` extracted
- `DesignRule.operator` added, `expected` now `unknown`

**Defaults** (`rules/default-rules.ts`):
- Each rule updated with explicit `operator` (mix of `regex` and `exists`)

**Storage** (`storage/index.ts`):
- `loadActiveRules()` runs `migrateRules` on raw user rules before returning
- Migrated user rules replace legacy V1 rules transparently

**Wire format** (`contents/types.ts`):
- `WireRule.operator` field added
- `WireExpected` now `string | number | WireRegex | {min,max} | string[] | null`
- `deserializeExpected(operator, wireExpected)` dispatches per operator
- `exists` always deserializes to `undefined`

**Parsers** (`options/parse-{markdown,properties}.ts`):
- Added `operator` to `FIELD_NAMES` / `VALID_FIELDS`

**Validator** (`options/validate-rules.ts`):
- New `isValidOperator` guard
- Operator validation error message
- Validation delegates final shape to `migrateRule`
- `summarizeRules` shows `[operator]:` prefix per rule
- Added `layout` to RULE_CATEGORIES

**Removed**:
- `rules/compare.ts` — replaced by comparator registry
- `tests/compare.test.ts` — superseded by per-comparator tests

Tests added (111 total, all pass):

- `tests/exact.test.ts` (5)
- `tests/regex.test.ts` (7)
- `tests/range.test.ts` (7)
- `tests/one-of.test.ts` (5)
- `tests/exists.test.ts` (4)
- `tests/normalize.test.ts` (~20)
- `tests/migrate-rule.test.ts` (~16)
- `tests/evaluate-rules.test.ts` rewritten (12 tests, all 5 operators + identity + unknown-op fallback)
- `tests/serialize-rule.test.ts` updated (range + oneOf + exists round-trips)

Verification: `bun run check` — typecheck clean,
**111/111 tests pass**, plasmo build green.

V1 rule files continue to load via migration. V2 rule
files with `operator: "oneOf" | "range" | "exists"` work
end-to-end through storage → wire → evaluator.

## V2.2 — Stable Element Identity ✅ COMPLETE

What landed:

- `rules/types.ts` — new `ElementIdentity` interface
  (scanId, tagName, cssPath, id, classNames, textPreview,
  bounds). `ElementStyles.identity: ElementIdentity | null`.
  `DriftResult.element: ElementIdentity | null`.
- `contents/types.ts` — re-exports `ElementIdentity` and
  `ElementStyles` from `rules/types.ts` so both modules share
  one definition.
- `contents/element-identity.ts` — new module:
  - `makeScanId()` — unique `ua-{counter}-{random}` ID
  - `attachScanId(el, scanId)` / `clearScanIds(elements)`
    — temporary `data-ui-audit-scan-id` attribute lifecycle
  - `generateCssPath(el)` — walks up to documentElement,
    prefers `#id` when present, otherwise uses
    `:nth-of-type(n)` only when sibling count > 1, else
    bare tag. Always walks the full path so the result is
    unambiguous.
  - `captureIdentity(el, scanId)` — bounds, classes, id,
    textPreview (truncated to 50 chars)
- `contents/dom-extractor.ts` — return shape changed to
  `ExtractionResult { extracted, scannedElements }`.
  Each matched element gets a scan ID attribute attached
  and its identity captured into `ElementStyles.identity`.
- `contents/index.ts` — collects scanned elements, calls
  `clearScanIds(scannedElements)` in `finally` so the
  attribute is always removed (success or error).
- `rules/evaluate-rules.ts` — drops the fake
  `nth-child` suffix from `result.selector` (was based on
  query index, wrong for duplicate selectors). Selector is
  now just the rule selector. `result.element` carries the
  full identity. `ruleId` uses scanId when available.
- `popup/index.tsx` — renders `result.element?.cssPath`
  when present, falls back to `result.selector` for
  no-match findings.

Tests added (53 total, all pass):

- `tests/element-identity.test.ts` (17 tests, uses
  happy-dom): scanId format + uniqueness, attach/clear
  attributes, CSS path generation (disconnected → null,
  full path with id, :nth-of-type when >1 siblings,
  bare tag when unique, id preference over nth-of-type,
  id escaping), captureIdentity (tagName, classes, id,
  null id, null textPreview, 50-char truncation, numeric
  bounds).
- `tests/evaluate-rules.test.ts` updated (10 tests): now
  passes identity into ElementStyles. New tests confirm
  identity attaches per finding, and no-match findings
  have `element: null`.

Verification: `bun run check` — typecheck clean, 53/53
tests pass, plasmo build green.

## V2.1 — Move Evaluation Into Content Scanner ✅ COMPLETE

What landed:

- `contents/types.ts` — wire format: `WireExpected` (string |
  `{__regex, source, flags}`), `WireRule`, `ScanPageRequest`,
  `ScanPageResponse`. Helpers `isWireRegex`, `serializeExpected`,
  `deserializeExpected`, `ruleToWire`, `wireToRule`.
- `contents/index.ts` — single `SCAN_PAGE` handler. Derives
  selector + property lists from rules, runs `extractStyles` then
  `evaluateRules` (now in the content script, with real DOM and
  `window.location.href` as the URL). Returns `DriftReport`.
  Wraps in try/catch so a thrown error returns an empty report
  with `error` field instead of an unhandled rejection.
- `popup/index.tsx` — stops importing `evaluateRules` and
  `ExtractedStyles`. Sends `SCAN_PAGE` with rules mapped through
  `ruleToWire`. Receives `DriftReport` directly from the content
  script; uses `report.url` instead of `tabs[0]?.url`.

Why a wire format: `chrome.tabs.sendMessage` uses structured
clone, which drops `RegExp` instances. Without serialization,
default rules with `expected: /regex/` would round-trip as
`{}` and break `compareValues` (it relies on `instanceof RegExp`
for the `i` / `g` / `m` flags). The serializer reconstructs
`new RegExp(source, flags)` on receive, so flags are preserved.

`rules/evaluate-rules.ts`, `rules/compare.ts`, `rules/types.ts`
unchanged. `DriftReport` / `DriftResult` shapes unchanged.

Tests added (35 total, all pass):

- `tests/evaluate-rules.test.ts` — 8 tests on the pure
  evaluator: empty rules, no-match → failed finding,
  exact pass/fail, multi-element per rule, RegExp expected,
  tolerance, expected serialized as RegExp source.
- `tests/serialize-rule.test.ts` — 12 tests: `isWireRegex`
  guard, round-trip of string expected, RegExp with flags
  preserved (including `/i` case-insensitive), no-flags RegExp,
  rule with/without tolerance.

Verification: `bun run check` green
(typecheck clean, 35/35 tests pass, plasmo build green).

## V2.0 — Baseline Hardening ✅ COMPLETE

Branch: `v2` (from updated `main`)

What landed:

- `tsconfig.json` — now includes `contents/`, `rules/`, `report/`,
  `storage/`, `popup/`, `options/`, `tests/`. Adds `DOM` lib and
  `chrome` + `bun` types. Excludes `node_modules`, `build`,
  `.plasmo/cache|.static|.gen-assets`.
- Installed `@types/chrome`, `@types/react`, `@types/react-dom`
  as devDependencies. Without these, `chrome.*` globals and React
  JSX produced dozens of implicit-any errors once source files
  started being type-checked.
- `package.json` — added `typecheck` (`tsc --noEmit`), `test`
  (`bun test`), `check` (chains typecheck + test + build).
- `rules/compare.ts` — guarded `parsePxValue` against `undefined`
  match group (uncovered because `noUncheckedIndexedAccess` had
  never applied to source files before).
- `options/parse-markdown.ts` — guarded all regex group accesses
  and the `rules[currentId]` bucket access for the same reason.
  Removed dead `DesignRule` type import (path was also wrong:
  `../../rules/types` from `options/` doesn't resolve).
- `options/parse-json.ts` and `options/parse-properties.ts` —
  removed the same dead `DesignRule` type import (never used in
  the file body).
- `options/validate-rules.ts` — fixed broken import path
  `../../rules/types` → `../rules/types`. The original path
  resolved at runtime because `import type` is stripped by
  Plasmo's bundler; `tsc --noEmit` is the first thing that
  actually resolved the modules and caught this.
- `tests/compare.test.ts` — 15 smoke tests covering exact,
  RegExp, regex-string (anchors / char classes / escapes), and
  tolerance paths. All pass.
- `tests/fixtures/static-page.html` — minimal static page that
  matches most default rules (typography, spacing, radius,
  colors). For future scanner tests in V2.1+.
- `tests/README.md` — explains the test runner and fixture.

Verification: `bun run check` (typecheck + 15/15 tests + build)
all green. V1 popup + options + scan flow unchanged.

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
