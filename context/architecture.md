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
│  - Send SCAN_PAGE → receive DriftReport                     │
│  - Render with grouping + source cards                      │
└─────────────────────────────────────────────────────────────┘
                │ chrome.tabs.sendMessage
                ▼
┌─────────────────────────────────────────────────────────────┐
│ Content script (extension, isolated world)                  │
│  - Query DOM, capture ElementIdentity, attach scan IDs      │
│  - Evaluate rules (pure, in real DOM context)                │
│  - Collect failed scan IDs → SourceBridgeClient            │
│  - window.postMessage to page world                         │
│  - Always clear scan IDs in finally                         │
└─────────────────────────────────────────────────────────────┘
                │ window.postMessage
                ▼
┌─────────────────────────────────────────────────────────────┐
│ React page world (user's app)                               │
│  - @ui-scanner/react-bridge imported during DEV              │
│  - Listener auto-starts on import                           │
│  - getElementContext from react-grab/primitives              │
│  - Returns serializable SourceContext only                  │
└─────────────────────────────────────────────────────────────┘
```

The protocol is unidirectional for source mapping: extension → page → extension. The page never sends unsolicited messages. Channel `"UI_SCANNER"`. Max 100 element IDs per request, default 2-second timeout.

## Out of V2 Scope (architectural)

- Shadow DOM crawling
- Cross-origin iframe crawling
- Production React instrumentation
- React Grab fork (upstream + adapter only)
- Multiple ruleset profiles
