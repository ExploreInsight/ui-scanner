# UI Audit Chrome Extension

## Overview

A Plasmo-based Chrome extension that audits React UIs against standardized design rules and generates actionable reports for AI coding agents (Claude Code, Codex, OpenAI CLI). The goal is not to fix UI directly, but to eliminate manual UI auditing.

## Goals

1. Eliminate manual UI auditing — no more inspecting components by hand
2. Generate AI-ready reports that agents can action immediately
3. Enforce design consistency through rule-driven (not AI-driven) standards
4. Keep everything local — no backend, no auth, no data leaves the browser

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

### In Scope

- Chrome extension using Plasmo
- DOM/style extraction and comparison
- Rule engine for design standards
- AI-ready report generation
- AI prompt generation for fix agents
- Local-first architecture (Chrome Storage API)
- Screenshot support (Phase 2)
- Batch scanning and export (Phase 3)
- CLI + Playwright crawler (Phase 4)
- CI integration (Phase 4)

### Out of Scope

- Automatic UI fixing — AI agents do the fixing, not the extension
- Backend or cloud services — everything is local
- User authentication — no accounts needed
- AI-driven rule generation — rules are authored, not AI-generated
- Database — Chrome Storage API is the only persistence

## Success Criteria

1. A user can open any page, click Scan, and get a drift report within seconds
2. The report can be copied as an AI-ready prompt with one click
3. An AI agent can take that report and fix the UI violations
4. Design rules are fully configurable and stored locally
5. No manual UI auditing is required for routine design consistency checks
