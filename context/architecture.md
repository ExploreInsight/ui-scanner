# Architecture Context

## Stack

| Layer       | Technology                       | Role                                      |
| ----------- | -------------------------------- | ----------------------------------------- |
| Framework   | Plasmo (React + TypeScript)      | Chrome extension framework                |
| UI          | Tailwind CSS (latest)            | Styling and component design              |
| Storage     | Chrome Storage API               | Local persistence for rules/data          |
| Source map  | react-grab (via bridge package)  | Dev-only React component source location  |
| Build       | Plasmo (`plasmo dev/build`)      | Dev server and production builds          |
| Workspace   | Bun workspaces                   | Extension + bridge packages + fixtures    |
| No Backend  | —                                | Everything runs client-side               |
| No Auth     | —                                | No authentication needed                  |

## System Boundaries

V2 introduces two new boundaries on top of V1:

- **`packages/bridge-protocol/`** — wire-format contract shared between the extension and the React page (channel constant, message envelopes, validators, `SourceContext` shape).
- **`packages/react-bridge/`** — page-side package the user's React app installs during development. Wraps `react-grab/primitives` behind a single adapter (`getSourceContext`) and listens for `SOURCE_MAPPING_REQUEST` envelopes.
- **`source-mapping/`** — extension-side helpers (`applySourcesToFindings`, `collectFailedScanIds`) that merge bridge responses into findings.
- **`contents/source-bridge-client.ts`** — extension-side client (content-script isolated world). Sends batched requests with timeout and max-IDs cap.

The V1 boundaries remain:

- `contents/` — Content scripts (DOM extraction, style computation, identity capture)
- `popup/` — Popup UI (scan trigger, report viewer, copy buttons)
- `rules/` — Rule definitions and rule engine (core business logic)
- `report/` — Report generation and formatting
- `storage/` — Chrome Storage API abstraction layer
- `options/` — Settings page (upload rule files)

## Storage Model

- **Chrome Storage (local/sync)**: Design rules, user configuration, scan history (limited)
- **No external storage**: Everything stays in the browser

## Auth and Access Model

- No authentication — the extension works entirely locally
- No user accounts, no API keys, no backend
- All data stays in the user's browser

## Architecture Principles

1. **Rule-driven, not AI-driven** — Design rules are the source of truth; AI only assists
2. **Business logic separate from UI** — Rule engine, DOM extraction, and report generation are independent of React components
3. **Everything typed** — TypeScript strict mode across the codebase
4. **Small reusable modules** — Single-purpose functions, composable utilities
5. **Feature-based** — Files organized by feature, not by technical role
6. **Adapter boundaries for unstable deps** — `react-grab` is wrapped behind a single `getSourceContext` so internals (Fiber) never leak into the core scanner

## Invariants

1. The design profile (rules) is the authoritative source of truth — never hardcode design values
2. AI never determines design standards — it only explains violations, generates fix prompts, suggests improvements, and generates patches
3. No data ever leaves the browser — no backend calls, no telemetry, no external APIs
4. Business logic never depends on UI components — the rule engine, DOM extractor, and report generator are pure TypeScript modules
5. (V2) Rule evaluation runs in the content script, not the popup, so the real DOM is always live during checks
6. (V2) Temporary `data-ui-audit-scan-id` attributes are always removed in a `finally` block, even on error
7. (V2) Source mapping is enrichment, not a scan gate — a failed React mapping never fails the audit. Findings without sources fall back to `{ status: "unavailable" }`
8. (V2) The bridge protocol is the only cross-world communication channel; no `eval`, no file-write operations, no privileged Chrome APIs exposed to the page

## V2 Layering

```
┌─────────────────────────────────────────────────────────────┐
│ Popup (extension, isolated from page)                       │
│  - Load active rules                                        │
│  - Send SCAN_PAGE → receive AuditReport                     │
│  - Render report.summary, source badges, per-error ScanError│
└─────────────────────────────────────────────────────────────┘
                │ chrome.tabs.sendMessage
                ▼
┌─────────────────────────────────────────────────────────────┐
│ Content script (extension, isolated world)                  │
│  - chrome.runtime.onMessage adapter (contents/index.ts)     │
│  - Delegates to runScan() in contents/scan-pipeline.ts      │
│  - runScan: extract → evaluate → resolve → report           │
└─────────────────────────────────────────────────────────────┘
                │ window.postMessage (BRIDGE_HELLO handshake first)
                ▼
┌─────────────────────────────────────────────────────────────┐
│ React page world (user's app)                               │
│  - @ui-scanner/react-bridge imported during DEV              │
│  - Listener auto-starts on import; answers BRIDGE_READY     │
│  - Falls back to {status:"unavailable"} if not grabbable   │
│  - Returns serializable SourceContext only                  │
└─────────────────────────────────────────────────────────────┘
```

The protocol is bidirectional for handshake + unidirectional for source mapping.
Channel `"UI_SCANNER"`. Max 100 element IDs per request, default 2-second per-batch
timeout, **150 ms handshake timeout** for bridge capability detection.

### V2.8 data flow

1. Popup sends `SCAN_PAGE { rules: WireRule[] }`.
2. `contents/index.ts` constructs a `ScanIdentityRegistry`, calls `runScan`.
3. `runScan` extracts DOM styles, evaluates rules into an `AuditReport` (schemaVersion: 2, summary, viewport, errors: ScanError[], findings: AuditFinding[]).
4. If any findings failed, `runScan` does the bridge handshake and posts batched `SOURCE_MAPPING_REQUEST` envelopes.
5. Each failed finding gets a `source: SourceContext` field from the bridge response or a `fallbackSourceContext()`.
6. `ScanIdentityRegistry.clearAll()` restores any prior `data-ui-audit-scan-id` attribute values or removes the attribute if there was none.
7. `AuditReport` travels back over `chrome.runtime.sendMessage`. Errors propagate as named `ScanError` entries (popup renders them with the `[CODE]` badge).

### V2.8 invariants (extends V2.5–V2.7)

1. The design profile (rules) is the authoritative source of truth — never hardcode design values.
2. AI never determines design standards — only explains violations, generates fix prompts, suggests improvements, generates patches.
3. No data ever leaves the browser.
4. Business logic never depends on UI components — the rule engine lives in `rules/`, the DOM/scan pipeline in `contents/scan-pipeline.ts`, the report formatters in `report/`. None import from `popup/` or `options/`.
5. Rule evaluation runs in the content script, not the popup, so the real DOM is always live during checks.
6. `data-ui-audit-scan-id` is removed in `finally`, even on error — and **its prior value is restored** (per `ScanIdentityRegistry.clearAll()`).
7. Source mapping is enrichment, not a scan gate — failures fall back to `{ status: "unavailable" }` and surface on `report.errors` as `BRIDGE_UNAVAILABLE` / `BRIDGE_TIMEOUT` / `SOURCE_MAPPING_FAILED`.
8. The bridge protocol is the only cross-world communication channel; no `eval`, no file-write operations, no privileged Chrome APIs exposed to the page.
9. A scanning element receives **one stable scan-id for the entire scan**, even when matched by multiple selectors — backed by `WeakMap<Element, scanId>`.
10. **Every failure produces a named finding** — silent zero-result runs are forbidden. Invalid selectors stamp `INVALID_SELECTOR` on `report.errors`; missing findings are visible.

## Out of V2 Scope (architectural)

- Shadow DOM crawling
- Cross-origin iframe crawling
- Production React instrumentation
- React Grab fork (upstream + adapter only)
- Multiple ruleset profiles

## V2.8 changes vs V2.7

* `rules/types.ts` introduced `AuditFinding` + `AuditReport` + `ReportSummary` + `ReportViewport` + `ScanError` + `ScanErrorCode`. The V1 `DriftResult` / `DriftReport` aliases are gone.
* `AuditFinding.findingId` is stable per scan; the same `ruleId` produces many `findingId`s. `ruleId` is the rule identity only.
* `contents/element-identity.ts` exposes `ScanIdentityRegistry` (WeakMap-backed, prior-value-preserving).
* `contents/scan-pipeline.ts` is the new testable core (`runScan`) — the chrome-runtime adapter in `contents/index.ts` no longer contains business logic.
* `contents/source-bridge-client.ts` runs a `BRIDGE_HELLO` handshake first; result is `bridgeStatus: "ok" | "unavailable" | "timeout"` plus `handshakeOk: boolean`. A scan with hundreds of failing findings and no bridge present completes in under a second.
* `contents/dom-extractor.ts` returns `{ extracted, scannedElements, errors }`. The errors array is the source of every `INVALID_SELECTOR` entry on `report.errors`.
* `packages/bridge-protocol/src/index.ts` adds `BRIDGE_HELLO`, `BRIDGE_READY`, `DEFAULT_HANDSHAKE_TIMEOUT_MS`, `BRIDGE_PROTOCOL_VERSION`, validators `isBridgeHello` / `isBridgeReady`. Version bumped to 0.2.0.
* `packages/react-bridge/src/message-listener.ts` answers `BRIDGE_READY` on every `BRIDGE_HELLO` it sees.
* `popup/index.tsx` renders `report.errors` entries with their `[CODE]` badge and renders the named `ScanError` from a chrome-side failure.
* `report/format-markdown.ts` adds a Summary block (rules evaluated / elements evaluated / errors / warnings / info); emits `findingId` per finding; uses `JSON.stringify` for non-string expected.
* `report/format-prompt.ts` references `findingId` in each finding heading so the coding agent can grep for it.

`context/progress-tracker.md` tracks the migration in full under the **V2.8 — Architecture Hardening** section.
