# UI Audit Chrome Extension

## Overview

A Plasmo-based Chrome extension that audits React UIs against standardized design rules and generates actionable reports for AI coding agents (Claude Code, Codex, OpenAI CLI). The goal is not to fix UI directly, but to eliminate manual UI auditing.

V2 extends the audit with **React source mapping**: failed findings can be traced back to the React component and source file that produced them, so AI agents can fix the actual code.

## Goals

1. Eliminate manual UI auditing — no more inspecting components by hand
2. Generate AI-ready reports that agents can action immediately
3. Enforce design consistency through rule-driven (not AI-driven) standards
4. Keep everything local — no backend, no auth, no data leaves the browser
5. (V2) Map violations to React component + source file via react-grab

## Core User Flow

1. User opens a page
2. User clicks Scan
3. Extension extracts DOM + computed styles
4. Extension compares against design rules
5. Raw drift report is generated
6. User copies AI-ready report
7. Claude Code / Codex / OpenAI CLI fixes the UI

## Features

### Core Scanning

- Extract DOM structure from current page
- Extract computed styles from elements
- Compare extracted values against rule definitions
- Generate raw drift report

### AI Report Generation

- Generate human-readable violation explanations
- Generate AI-ready fix prompts
- Generate code patches
- Screenshot support

### Batch & Automation

- Batch reports across multiple pages
- Export reports in multiple formats
- Playwright crawler for automated scanning
- CLI tool for CI integration

### Multi-Device

- Desktop scanning
- Tablet scanning
- Mobile scanning

## Scope

### In Scope (V1 + V2)

- Chrome extension using Plasmo
- DOM/style extraction and comparison
- Rule engine for design standards (V1 string-guessing → V2 explicit operators)
- User-uploadable rule files (JSON / Markdown / .properties)
- AI-ready report generation
- AI prompt generation for fix agents
- Local-first architecture (Chrome Storage API)
- Stable element identity (scan ID + CSS path + bounds)
- React source mapping via `@ui-scanner/react-bridge` (dev-only opt-in)
- Bridge protocol over `window.postMessage` between content script (isolated world) and React page world
- Grouped popup cards (by component / file / rule)
- Three copy formats: raw JSON, markdown, coding-agent prompt

### Out of Scope (V2 explicitly)

- Full-site route crawling
- Playwright scanning
- Screenshots / visual regression
- AI analysis or AI-generated guardrails
- Automatic CSS fixes
- Figma integration
- CI enforcement
- Shadow DOM crawling
- Cross-origin iframe crawling
- Production React instrumentation
- Forking React Grab (upstream + adapter only)
- Multiple ruleset profiles / per-project switching

### Out of Scope (general)

- Automatic UI fixing — AI agents do the fixing, not the extension
- Backend or cloud services — everything is local
- User authentication — no accounts needed
- AI-driven rule generation — rules are authored, not AI-generated
- Database — Chrome Storage API is the only persistence

## Success Criteria

1. A user can open any page, click Scan, and get a drift report within seconds
2. The report can be copied as an AI-ready prompt with one click
3. (V2) Each finding with a React source resolution includes the
   component name and source file path
4. (V2) Findings from non-React pages still work; source is `unavailable`
5. An AI agent can take the report and fix the UI violations
6. Design rules are fully configurable and stored locally
7. (V2) Existing V1 rule files keep loading via migration
8. No manual UI auditing is required for routine design consistency checks
