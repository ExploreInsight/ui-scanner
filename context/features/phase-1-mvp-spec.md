# Phase 1 — MVP

## Goal

Chrome extension using Plasmo (React + TypeScript + Tailwind) that scans the current page, extracts DOM styles, compares them against design rules, and generates an AI-ready drift report.

## Problem

Manual UI auditing is slow, repetitive, and doesn't scale. Developers inspect components by hand, write notes, build prompts, and send to AI agents. There is no automated way to check a rendered page against a set of design rules (typography, spacing, radius, colors) and get a report an AI agent can action.

## Scope

- Scaffold Plasmo project with TypeScript + Tailwind
- Rule engine: pure TypeScript module that compares computed styles against rules
- DOM extraction: content script that traverses the page and extracts `getComputedStyle()`
- Report generation: format drift results as raw JSON, human-readable markdown, and AI-ready prompts
- Copy-to-clipboard for reports
- Popup UI: scan button, loading/error/done states, inline results
- Default design rules bundled in the extension
- Chrome Storage for rule overrides

## Out of Scope

- Screenshot capture
- Batch scanning (multiple tabs/pages)
- Export to file
- CLI tool
- Playwright crawler
- Rule editor UI
- Agent integration (sending reports to agents)
- Backend, authentication, cloud — everything is local

## Requirements

1. User clicks "Scan" in the popup on any page
2. Content script extracts computed styles from elements matching rule selectors
3. Rule engine evaluates styles against bundled default rules
4. User sees a formatted drift report directly in the popup
5. User can copy the report (JSON, markdown, or AI prompt) with one click
6. Design rules are typed objects, never hardcoded in UI components
7. All business logic is independent of Chrome APIs and React components
8. Extension uses Chrome Storage API for persistence, nothing else

## Technical Design

### Pipeline

```
Popup (Scan Button)
    │
    ▼
Content Script (DOM)
    └── extractStyles(selectors, properties)
            │
            ▼
        ExtractedStyles[]
            │
            ▼
Rule Engine (pure TS)
    └── evaluateRules(rules, styles) → DriftReport
            │
            ▼
Report Generator
    ├── formatRaw()     → JSON string
    ├── formatMarkdown() → Markdown string
    └── formatPrompt()  → AI-ready prompt
            │
            ▼
Popup (Results View)
    └── Copy to clipboard
```

### Data Models

```typescript
// ─── Rules ───

type RuleCategory = "typography" | "spacing" | "border-radius" | "colors" | "component";

interface DesignRule {
  id: string;
  category: RuleCategory;
  property: string;
  selector: string;
  expected: string | RegExp;
  tolerance?: number;
  severity: "error" | "warning" | "info";
  description: string;
}

// ─── DOM Extraction ───

interface ExtractedStyles {
  selector: string;
  elements: ElementStyles[];
}

interface ElementStyles {
  tag: string;
  className: string;
  styles: Record<string, string>;
  index: number;
}

// ─── Drift Report ───

interface DriftReport {
  url: string;
  timestamp: number;
  results: DriftResult[];
}

interface DriftResult {
  ruleId: string;
  passed: boolean;
  selector: string;
  property: string;
  expected: string;
  actual: string | null;
  severity: "error" | "warning" | "info";
  category: RuleCategory;
  description: string;
}

// ─── Report Context ───

interface ReportContext {
  projectName?: string;
  componentPath?: string;
  notes?: string;
}
```

### Step-by-Step Implementation Order

| Step | Module | Files |
|------|--------|-------|
| 1 | Scaffold | Plasmo init, popup boilerplate |
| 2 | Rule Engine | `src/rules/types.ts`, `compare.ts`, `evaluate-rules.ts`, `default-rules.ts`, `index.ts` |
| 3 | DOM Extraction | `src/content/types.ts`, `dom-extractor.ts`, `index.ts` |
| 4 | Report Gen | `src/report/types.ts`, `format-raw.ts`, `format-markdown.ts`, `format-prompt.ts`, `clipboard.ts`, `index.ts` |
| 5 | Popup UI | `src/popup/index.tsx`, wiring the full pipeline |
| 6 | Storage + Polish | `src/storage/`, error/loading states, build validation |

## Folder Structure

```
ui-audit/
├── popup/
│   └── index.tsx              # Popup entry (scan button + results)
├── content/
│   ├── index.ts               # Content script entry
│   ├── dom-extractor.ts       # DOM traversal + style extraction
│   └── types.ts               # ExtractedStyles, ElementStyles
├── rules/
│   ├── index.ts               # Public API
│   ├── types.ts               # DesignRule, DriftReport, RuleCategory
│   ├── compare.ts             # Exact, regex, tolerance comparison
│   ├── evaluate-rules.ts      # evaluateRules(rules, styles) → DriftReport
│   └── default-rules.ts       # Bundled rules
├── report/
│   ├── index.ts               # Public API
│   ├── types.ts               # ReportContext, ReportFormatter
│   ├── format-raw.ts          # JSON output
│   ├── format-markdown.ts     # Human-readable
│   ├── format-prompt.ts       # AI-ready prompt
│   └── clipboard.ts           # Copy-to-clipboard
├── storage/
│   └── index.ts               # Chrome Storage read/write
├── utils/
│   └── index.ts               # Shared helpers
├── package.json
├── tsconfig.json
└── tailwind.config.ts
```

## Future Improvements

- Screenshot capture and inclusion in reports
- Batch scanning across multiple tabs
- Export reports to file (JSON, MD, HTML)
- Rule editor UI inside popup
- Agent integration (pipe report directly to AI tools)
- Playwright-based CLI for CI automation
