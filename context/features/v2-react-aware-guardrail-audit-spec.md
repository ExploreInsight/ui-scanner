# Phase V2 — React-Aware Guardrail Audit

## Goal

Extend Phase 2 with:

1. Reliable element identity (every finding points to one exact DOM element).
2. Evaluation moved into the content script so real DOM is available during rule checks.
3. Explicit rule operators (`exact`, `regex`, `range`, `oneOf`, `exists`) replacing V1 string-guessing.
4. CSS style normalization (longhand spacing, color normalization, pixel parsing).
5. Optional React source mapping via `react-grab/primitives`, behind an adapter, never required.
6. V1 rule files continue to work via migration.
7. Grouped, source-aware reports (raw / markdown / coding-agent prompt) ready to paste into Claude Code, Codex, etc.

V2 is rule-driven. AI is **not** used for scanning, comparison, or report generation.

## Problem

V1 workflow:

```
Open page → find inconsistent element → inspect → find component → write issue → repeat → build prompt
```

V2 workflow:

```
Open page → click Scan → receive violations with React component + source file → copy report
```

V1 also leaks element identity at the popup ↔ content boundary. The content script serializes only `tag`, `className`, `styles`, `index` — the real DOM element is lost before source mapping can run. V1 cannot reliably attach React source.

## Out of Scope

- Full-site route crawling.
- Playwright scanning.
- Screenshots / visual regression.
- AI analysis or AI-generated guardrails.
- Automatic CSS fixes.
- Figma integration.
- CI enforcement.
- Shadow DOM crawling.
- Cross-origin iframe crawling.
- Production React instrumentation.
- Forking React Grab (use upstream + adapter only).
- Multiple ruleset profiles / per-project switching.

## User Flow

1. User opens popup → clicks **Scan Page**.
2. Extension loads active rules (defaults or user-uploaded V1/V2).
3. Rules migrate to V2 schema if needed (V1 fields stay compatible).
4. Content scanner queries each selector, captures exact DOM elements.
5. Rules are evaluated inside the content script while DOM is live.
6. Failed elements receive temporary `data-ui-audit-scan-id` attributes.
7. React bridge (if present) maps failed elements to source context.
8. Temporary IDs are always removed.
9. Popup receives serializable report with stable element identity + optional source.
10. User groups by component or file, copies raw / markdown / coding-agent prompt.

Scan must complete and return findings even when:
- The page is non-React.
- The bridge is absent.
- React Grab throws.
- Some selectors are invalid.

## Architecture

### 6.1 Plasmo Extension (existing, evolved)

Owns: popup, options, storage, scan orchestration, report formatting, clipboard, messaging.

Changes:
- Sends complete normalized rules to the content script.
- No longer calls `evaluateRules()` directly — receives `AuditFinding[]` from content.
- Renders source context in cards.

### 6.2 Content Scanner

`contents/` — runs in the isolated extension world, has access to the real DOM.

Owns:
- Receiving complete rules.
- Querying matching elements (`querySelectorAll`).
- Reading and normalizing computed styles.
- Evaluating guardrails (V2 comparators).
- Assigning temporary scan IDs.
- Asking the bridge for source context on failures.
- Returning final findings.

Rule evaluation **moves here** from the popup.

### 6.3 React Bridge

`packages/react-bridge/` — runs in the **page world** (not the isolated extension world).

A development-only npm package installed by the user's React project:

```ts
if (import.meta.env.DEV) {
  import("@ui-scanner/react-bridge")
}
```

Owns:
- Listening for source-mapping requests.
- Calling `react-grab/primitives` (`getElementContext`, `getElementSelector`, `getElementBounds`, `isElementGrabbable`).
- Returning serializable source context.
- Never sending data anywhere.

All React Grab usage is hidden behind `packages/react-bridge/src/react-grab-mapper.ts`. React Grab is an npm dependency of the bridge, never imported from the extension core.

### 6.4 Communication Bridge

Content scripts run in an isolated JavaScript world. The React app runs in the page world. They share DOM but not JS variables.

Protocol: `window.postMessage` with channel tag `"UI_SCANNER"`.

`packages/bridge-protocol/` — shared constants + serializable TypeScript types. Imported by both the extension bridge client and the page bridge listener.

Rules:
- Validate every incoming message (channel + type + shape).
- Accept only known message types.
- Accept responses only for active pending request IDs.
- Apply a timeout.
- Limit max element IDs per request.
- Never expose Chrome extension APIs to the webpage.
- Never `eval` strings received from the webpage.
- Never accept file-write or terminal commands from the webpage.

## Folder Structure

Keep the extension at repo root. Bridge packages live under `packages/`.

```
contents/
  index.ts
  scan-page.ts
  collect-elements.ts
  element-identity.ts
  style-normalizer.ts
  source-bridge-client.ts
  types.ts

rules/
  types.ts
  evaluate-rule.ts
  evaluate-element.ts
  migrate-rule.ts
  comparator-registry.ts

rules/comparators/
  exact.ts
  regex.ts
  range.ts
  one-of.ts
  exists.ts

source-mapping/
  types.ts
  merge-source-context.ts
  fallback-source-context.ts

report/
  format-raw.ts
  format-markdown.ts
  format-prompt.ts
  group-findings.ts
  types.ts

storage/
  index.ts
  rule-schema-version.ts

popup/
  index.tsx

options/
  index.tsx
  parse-rules.ts
  parse-json.ts
  parse-markdown.ts
  parse-properties.ts
  validate-rules.ts

packages/
  bridge-protocol/
    package.json
    src/index.ts
  react-bridge/
    package.json
    src/index.ts
    src/react-grab-mapper.ts
    src/message-listener.ts
    src/types.ts

tests/
  fixtures/
  rules/
  scanner/
  source-mapping/
```

## Data Types

### DesignRule (V2)

```ts
interface DesignRule {
  id: string
  category:
    | "typography"
    | "spacing"
    | "border-radius"
    | "colors"
    | "component"
    | "layout"
  selector: string
  property: string
  operator:
    | "exact"
    | "regex"
    | "range"
    | "oneOf"
    | "exists"
  expected: unknown
  tolerance?: number
  severity:
    | "error"
    | "warning"
    | "info"
  description: string
}
```

`operator` is explicit. V1's "string-might-be-regex" heuristic is gone.

### ElementIdentity

```ts
interface ElementIdentity {
  scanId: string
  tagName: string
  cssPath: string | null
  id?: string
  classNames: string[]
  textPreview?: string
  bounds: {
    x: number
    y: number
    width: number
    height: number
  }
}
```

`cssPath` is a stable selector path, **not** an `nth-child()` index from `querySelectorAll`. The scan ID is a temporary attribute removed after the scan.

### SourceContext

```ts
interface SourceContext {
  status:
    | "resolved"
    | "partial"
    | "unavailable"
    | "error"
  framework?: "react"
  componentName?: string
  filePath?: string
  lineNumber?: number
  columnNumber?: number
  componentStack?: string[]
  errorMessage?: string
}
```

### AuditFinding

```ts
interface AuditFinding {
  findingId: string
  ruleId: string
  passed: boolean
  category: DesignRule["category"]
  severity: DesignRule["severity"]
  element: ElementIdentity
  property: string
  expected: unknown
  actual: string | null
  description: string
  source: SourceContext
}
```

### AuditReport

```ts
interface AuditReport {
  schemaVersion: 2
  url: string
  timestamp: number
  viewport: {
    width: number
    height: number
    devicePixelRatio: number
  }
  ruleSource: "default" | "user"
  rulesEvaluated: number
  elementsEvaluated: number
  summary: {
    passed: number
    failed: number
    errors: number
    warnings: number
    sourceResolved: number
    sourceUnavailable: number
  }
  findings: AuditFinding[]
}
```

## Style Normalization

Computed CSS is normalized before comparison.

Required:
- Trim whitespace.
- Normalize color values.
- Normalize numeric CSS values.
- Parse pixel values.
- Convert font-weight names where useful.
- Split spacing shorthand into longhand values.
- Handle empty values consistently.
- Preserve the original computed value for reporting.

Spacing longhand preferred:

```
padding-top / padding-right / padding-bottom / padding-left
margin-top  / margin-right  / margin-bottom  / margin-left
```

Do not depend only on `padding: 8px 16px`.

### Initial V2 supported properties

Prioritize:
- `font-family`
- `font-size`
- `font-weight`
- `line-height`
- `letter-spacing`
- `padding-top` / `padding-right` / `padding-bottom` / `padding-left`
- `margin-top` / `margin-right` / `margin-bottom` / `margin-left`
- `gap`
- `row-gap`
- `column-gap`
- `border-radius`
- `color`
- `background-color`
- `width`
- `height`
- `min-width`
- `max-width`
- `display`
- `align-items`
- `justify-content`
- `overflow`
- `overflow-x`
- `overflow-y`

Do not normalize every CSS property in the first pass.

## Comparator Registry

Simple registry, no factory-class architecture:

```ts
const comparatorRegistry = {
  exact:  compareExact,
  regex:  compareRegex,
  range:  compareRange,
  oneOf:  compareOneOf,
  exists: compareExists
}
```

Each comparator:
- Pure function.
- Receives normalized actual + expected.
- Returns `{ passed: boolean; reason?: string }`.
- Has unit tests.
- Never accesses DOM.
- Never formats reports.

## Backward Compatibility

V1 uploaded rule files keep working.

Migration steps on load:
1. Detect V1 vs V2 (presence of `operator`).
2. Convert V1 to V2 internal format.
3. Default missing operator:
   - `expected` is RegExp → `regex`.
   - `expected` is string with regex-like shape → `regex`.
   - Else → `exact`.
4. Validate converted rule.
5. Evaluate only the normalized V2 representation.

Settings preview shows which operator was chosen per migrated rule.

## React Grab Integration

### Rules

- Install React Grab as an npm dependency inside `@ui-scanner/react-bridge`.
- Do **not** copy or fork React Grab.
- All usage goes through `react-bridge/src/react-grab-mapper.ts`.
- Never let React Grab types or Fiber objects leak into core scanner types.

### Primitives used

```ts
import {
  getElementContext,
  getElementSelector,
  getElementBounds,
  isElementGrabbable
} from "react-grab/primitives"
```

Extract only the fields the report needs: `componentName`, `filePath`, `lineNumber`, `columnNumber`, `componentStack`, `selector`.

Do **not** serialize:
- React Fiber objects.
- Full internal React structures.
- Functions.
- Circular values.
- Complete page state.

### Mapping algorithm

For every failed DOM element:

1. Generate a unique scan ID.
   ```ts
   element.setAttribute("data-ui-audit-scan-id", scanId)
   ```
2. Batch scan IDs and send to React bridge.
3. Bridge queries `document.querySelector(\`[data-ui-audit-scan-id="${scanId}"]\`)`.
4. Bridge calls `getElementContext(element)`.
5. Bridge returns serialized `SourceContext`.
6. Content scanner merges into the matching finding.
7. **Always** remove all temporary IDs in a `finally` block.

### Failure handling

Source mapping is enrichment, not a scan gate. A failed React mapping never fails the whole audit. Fallback:

```json
{ "status": "unavailable" }
```

DOM guardrail findings remain in the report.

### Dependency risk

React Grab depends on `bippy` (React internals). React-internal integrations can break between React versions. All React Grab usage stays behind the adapter. Pin the tested React Grab version in the lockfile — no unpinned `latest` in production.

## Bridge Protocol

`packages/bridge-protocol/src/index.ts` exports only constants + serializable types.

```ts
interface SourceMappingRequest {
  channel: "UI_SCANNER"
  type: "SOURCE_MAPPING_REQUEST"
  requestId: string
  elementIds: string[]
}

interface SourceMappingResponse {
  channel: "UI_SCANNER"
  type: "SOURCE_MAPPING_RESPONSE"
  requestId: string
  mappings: Array<{
    elementId: string
    source: SourceContext
  }>
}
```

Validation:
- Known channel + type only.
- Active request ID only.
- Timeout (default 2s).
- Max element IDs per request (default 100).
- Never expose Chrome APIs to the webpage.
- Never `eval`.
- Never accept privileged operations.

## Implementation Phases

### V2.0 — Baseline Hardening

- Confirm `main` builds.
- Record V1 behaviour.
- Add `typecheck` script.
- Fix `tsconfig.json` (currently includes only `.plasmo/index.d.ts` — source files aren't fully type-checked).
- Fix incorrect imports.
- Add basic unit-test setup.
- Add one fixture HTML page.
- Verify existing rule upload + scan flow.

Required scripts:

```json
{
  "typecheck": "tsc --noEmit",
  "test": "<selected-test-runner>",
  "check": "bun run typecheck && bun run test && bun run build"
}
```

**Acceptance**: build passes, typecheck passes, V1 scan still works, no architecture change yet.

### V2.1 — Move Evaluation Into Content Scanner

- Popup sends full normalized rules.
- Content script queries elements.
- Content script evaluates each element.
- Content script returns complete findings.
- Popup stops calling `evaluateRules()` directly.
- Report output remains V1-compatible in count + shape.

**Acceptance**: V1 report counts equivalent, real DOM available during evaluation, scan still works on non-React pages, no React Grab yet.

### V2.2 — Stable Element Identity

- Scan ID + CSS path + tag + id + classes + text preview + bounds + cleanup.
- Duplicate selectors don't overwrite each other.
- No fake `nth-child()` from query result index.
- Temporary attributes always removed.

**Acceptance**: every failed finding identifies one exact DOM element; cleanup verified on success and error paths.

### V2.3 — Rule Schema V2

- Explicit operators.
- Comparator registry.
- Style normalization.
- Schema version.
- V1 migration.
- Parser + validation updates.

**Acceptance**: existing V1 rule files still load, new V2 rules support all five operators, each comparator has tests, invalid rules show useful errors.

### V2.4 — React Bridge Spike

Create a small Vite React fixture app with `ProductCard`, `PrimaryButton`, `PageHeader`, ≥ 3 intentional violations.

Create `@ui-scanner/react-bridge` and prove a failed DOM element can produce `componentName`, `filePath`, `lineNumber`, `columnNumber`, `componentStack`.

Do **not** build final UI before the spike succeeds.

**Acceptance**:
- ≥ 2 components resolve correctly.
- 1 nested element resolves to its owning component.
- Mapping failure returns `unavailable`.
- No backend or external API.
- Normal scan still works when bridge is absent.

If primitive-only integration cannot produce stable source locations, document the limitation before considering deeper React Grab initialization or a fork.

### V2.5 — Full Source Mapping Integration

- Shared protocol package.
- Extension bridge client.
- Page bridge listener.
- Batch failed element IDs.
- React Grab only on failures.
- Merge mapping results.
- Timeout + fallback.
- Clean up temporary IDs.

**Acceptance**: one click returns violations with source context; bridge absence and bridge timeout don't break scan; mapping errors visible but non-fatal.

### V2.6 — Report and Popup Improvements

Update report cards:

```
ProductCard
src/components/ProductCard.tsx:42

Rule: card-padding
Expected: 16px
Actual: 12px
```

Add:
- Group by source file.
- Group by component.
- Duplicate violation count.
- Source resolution status.
- Copy raw / markdown / coding-agent.

Never hide individual findings because they're grouped.

**Acceptance**: reports deterministic, no AI required, copied report contains enough for a coding agent to locate the code.

### V2.7 — Final Verification

Verify against:
1. Static HTML page.
2. Vite React application.
3. Next.js dev application.
4. Page without React bridge.
5. Page with invalid selectors.
6. Page with many matching elements.
7. Existing V1 uploaded rule files.
8. New V2 rule files.

Run:

```bash
bun run typecheck
bun run test
bun run build
```

Update all documentation.

## Testing Requirements

### Unit tests

- Exact comparator.
- Regex comparator.
- Range comparator.
- `oneOf` comparator.
- Exists comparator.
- Pixel parsing.
- Color normalization.
- Spacing longhand extraction.
- V1 → V2 migration.
- Rule validation.
- Message validation.
- Finding grouping.

### Scanner tests

- No matching selector.
- One matching element.
- Multiple matching elements.
- Invalid selector.
- Hidden element.
- Duplicate classes.
- Same component repeated.
- Cleanup after success.
- Cleanup after failure.
- Bridge timeout.

### React mapping tests

- Direct component element.
- Nested DOM child.
- Multiple instances of the same component.
- Component without source location.
- Non-React element.
- Bridge unavailable.
- React Grab throws.

## Performance Rules

- Evaluate each unique selector once.
- Cache `getComputedStyle()` per element during one scan.
- Map React source only for failed elements.
- Deduplicate identical element/rule pairs.
- Batch bridge requests.
- Configurable maximum finding count.
- No screenshots.
- No AI calls.
- No complete DOM snapshots.
- No retained Fiber objects.
- No temporary DOM attributes after the scan.

## Error Handling

Scan errors are distinguishable:

```
SCAN_FAILED
RULE_VALIDATION_FAILED
INVALID_SELECTOR
BRIDGE_UNAVAILABLE
BRIDGE_TIMEOUT
SOURCE_MAPPING_FAILED
REPORT_FORMAT_FAILED
```

- Source mapping errors → warnings.
- Rule-engine / scanner failures → scan errors.
- One invalid selector must not cancel other rules.

## Files to CREATE

| File | Purpose |
|------|---------|
| `context/features/v2-react-aware-guardrail-audit-spec.md` | This file. |
| `rules/migrate-rule.ts` | V1 → V2 rule migration. |
| `rules/evaluate-rule.ts` | Single-rule evaluation (extracted). |
| `rules/evaluate-element.ts` | Per-element evaluation loop. |
| `rules/comparator-registry.ts` | Operator dispatch. |
| `rules/comparators/exact.ts` | Exact match. |
| `rules/comparators/regex.ts` | Regex match. |
| `rules/comparators/range.ts` | Numeric range. |
| `rules/comparators/one-of.ts` | Membership. |
| `rules/comparators/exists.ts` | Property exists + non-empty. |
| `contents/scan-page.ts` | Top-level scan orchestration. |
| `contents/collect-elements.ts` | `querySelectorAll` + per-element data. |
| `contents/element-identity.ts` | Scan ID, CSS path, bounds, cleanup. |
| `contents/style-normalizer.ts` | getComputedStyle + normalize. |
| `contents/source-bridge-client.ts` | postMessage to page world. |
| `source-mapping/types.ts` | `SourceContext` + helpers. |
| `source-mapping/merge-source-context.ts` | Merge bridge response into findings. |
| `source-mapping/fallback-source-context.ts` | Default `unavailable` source. |
| `report/group-findings.ts` | Group by component / file. |
| `report/types.ts` | `AuditReport`, `AuditFinding`. |
| `storage/rule-schema-version.ts` | Version constant + migration hook. |
| `packages/bridge-protocol/package.json` | Bridge protocol package. |
| `packages/bridge-protocol/src/index.ts` | Channel, types, validators. |
| `packages/react-bridge/package.json` | React bridge package. |
| `packages/react-bridge/src/index.ts` | Public entry, dev-only init. |
| `packages/react-bridge/src/react-grab-mapper.ts` | Adapter around `react-grab/primitives`. |
| `packages/react-bridge/src/message-listener.ts` | Listens for source-mapping requests. |
| `packages/react-bridge/src/types.ts` | Internal bridge types. |
| `tests/fixtures/*` | HTML + React fixture pages. |
| `tests/rules/*` | Comparator + migration tests. |
| `tests/scanner/*` | Scanner tests. |
| `tests/source-mapping/*` | Bridge tests. |

## Files to TOUCH

| File | Change |
|------|--------|
| `contents/index.ts` | Wire scanner + bridge client. |
| `contents/types.ts` | Add `AuditFinding`, `AuditReport`. |
| `rules/types.ts` | V2 `DesignRule` with explicit `operator`. |
| `rules/compare.ts` | Replaced by `rules/comparators/*` (kept only during migration). |
| `rules/evaluate-rules.ts` | Split into `evaluate-rule.ts` + `evaluate-element.ts`. |
| `rules/default-rules.ts` | Migrate to V2 schema. |
| `rules/index.ts` | Re-export V2 types + comparators. |
| `storage/index.ts` | Load + persist V2 rules; run migration. |
| `popup/index.tsx` | Stop calling `evaluateRules`; render V2 report + grouping + copy buttons. |
| `report/format-raw.ts` | V2 report shape. |
| `report/format-markdown.ts` | Group by component / file; show source. |
| `report/format-prompt.ts` | Coding-agent prompt with source. |
| `package.json` | Add `typecheck`, `test`, `check` scripts; bridge workspace. |
| `tsconfig.json` | Include source files (not just `.plasmo/index.d.ts`). |
| `plasmo.config.ts` | Register `packages/react-bridge` only if it needs bundling (likely not — it's a standalone npm package). |
| `context/progress-tracker.md` | Add V2 phases; track per-phase status. |
| `context/plan.md` | Add V2 phases from this document. |
| `context/project-overview.md` | Add React-aware source mapping, dev bridge, non-React fallback. |
| `context/architecture.md` | Add content scanner evaluation, isolated-world relay, page-world bridge, adapter boundary, bridge protocol. |
| `context/ai-workflow-rules.md` | Add: no AI for guardrails, no screenshots, no fork without documenting why adapter failed. |

## Files NOT to touch

| File | Why |
|------|-----|
| `options/parse-rules.ts` | Parser shape unchanged; only output schema migrates internally. |
| `options/parse-json.ts` | Same. |
| `options/parse-markdown.ts` | Same. |
| `options/parse-properties.ts` | Same. |
| `options/validate-rules.ts` | Validates V1 fields; migration runs downstream. |
| `options/index.tsx` | UI unchanged; preview can show migrated operator when displayed. |
| React Grab source files | External dependency, never forked in V2. |

## Manifest impact

`options_ui` from Phase 2 remains. V2 does **not** add new Chrome permissions:

- Content script already has `activeTab` and DOM access.
- Bridge protocol uses `window.postMessage` — no `externally_connectable` needed.

## Acceptance Criteria

V2 is complete only when:

1. User opens a React dev page.
2. Clicks **Scan Page** once.
3. Extension checks page against active guardrails.
4. Every finding has accurate DOM identity.
5. React findings include component + source info when bridge present.
6. Non-React findings still work.
7. Missing React bridge does not break scanning.
8. Existing V1 rules remain usable.
9. Reports generated without AI.
10. User can copy one developer-ready report.
11. `bun run typecheck`, `bun run test`, `bun run build` all pass.
12. Context documentation matches implementation.

## Final Output Example

```
UI Audit Report

URL: http://localhost:3000/products
Viewport: 1440 × 900

Summary:
- 48 rules evaluated
- 132 elements checked
- 11 violations
- 9 React sources resolved
- 2 source mappings unavailable

Component: ProductCard
Source: src/components/ProductCard.tsx:42:7
Element: .product-card > h3

Violation: card-title-font-size
Category: typography
Severity: warning
Property: font-size
Expected: 16px
Actual: 14px

Component: PrimaryButton
Source: src/components/PrimaryButton.tsx:18:5
Element: button.primary-button

Violation: primary-button-height
Category: component
Severity: error
Property: height
Expected: 40px
Actual: 36px
```

## Execution Rules

- Read all context files before editing.
- Preserve working V1 functionality.
- Work phase by phase.
- Do **not** combine the React Grab spike with scanner refactoring.
- Commit after each verified phase.
- Update `progress-tracker.md` after every meaningful change.
- Run typecheck, tests, build before each phase is marked complete.
- Do **not** silently change product scope.
- Do **not** add AI, screenshots, Playwright, or auto-fixing.
- Do **not** modify or fork React Grab during the first implementation.
- Keep React Grab behind an adapter.
- When uncertain, implement the smallest deterministic solution that preserves V1 behaviour.

## Build verification

After each phase:

```bash
bun run typecheck
bun run test
bun run build
```

All three must pass before the phase is marked complete.
