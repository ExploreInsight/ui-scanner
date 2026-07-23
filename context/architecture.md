# Architecture Context

## Stack

| Layer       | Technology                    | Role                              |
| ----------- | ----------------------------- | --------------------------------- |
| Framework   | Plasmo (React + TypeScript)   | Chrome extension framework        |
| UI          | Tailwind CSS (latest)         | Styling and component design      |
| Storage     | Chrome Storage API            | Local persistence for rules/data  |
| Build       | Plasmo (`plasmo dev/build`)   | Dev server and production builds  |
| No Backend  | —                             | Everything runs client-side       |
| No Auth     | —                             | No authentication needed          |

## System Boundaries

- `src/background/` — Background service worker (long-running tasks, messaging)
- `src/content/` — Content scripts (DOM extraction, style computation)
- `src/popup/` — Popup UI (scan trigger, report viewer)
- `src/rules/` — Rule definitions and rule engine (core business logic)
- `src/report/` — Report generation and formatting
- `src/utils/` — Shared utilities (DOM helpers, type definitions)
- `src/storage/` — Chrome Storage API abstraction layer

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

## Invariants

1. The design profile (rules) is the authoritative source of truth — never hardcode design values
2. AI never determines design standards — it only explains violations, generates fix prompts, suggests improvements, and generates patches
3. No data ever leaves the browser — no backend calls, no telemetry, no external APIs
4. Business logic never depends on UI components — the rule engine, DOM extractor, and report generator are pure TypeScript modules
