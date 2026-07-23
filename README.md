# UI Audit

A Plasmo-based Chrome extension that audits React UIs against user-configurable design rules and generates AI-ready reports for fix agents (Claude Code, Codex, OpenAI CLI).

## What it does

1. Open any page
2. Click the extension icon → **Scan Page**
3. Get a drift report comparing the page's computed styles against your rules
4. Copy the report as raw JSON, markdown, or AI-ready prompt
5. Paste into your fix agent

The extension itself never fixes anything — it generates reports. Fix agents do the work.

## Stack

- **Framework**: [Plasmo](https://www.plasmo.com/) (React + TypeScript)
- **UI**: Tailwind CSS v4 (pre-compiled via CLI, no postcss config in repo)
- **Storage**: Chrome Storage API (local)

## Folder layout

```
.
├── popup/              # Browser action popup (scan button + results)
├── contents/           # Content scripts (DOM extraction)
├── options/            # Options page (user rules upload)
├── rules/              # Design rule engine (pure TypeScript)
├── report/             # Report formatters (raw / markdown / prompt)
├── storage/            # Chrome Storage abstraction
├── context/            # Specs + progress tracker
├── plasmo.config.ts
└── package.json
```

## Development

```bash
bun install
bun run build       # compiles Tailwind + builds extension
bun run dev         # watch mode
```

Output goes to `build/chrome-mv3-prod/`. Load as unpacked extension in Chrome.

## Phase status

See [context/progress-tracker.md](context/progress-tracker.md).

- **Phase 1** ✅ MVP — scan, rule engine, 3 copy formats
- **Phase 2** 🚧 User-configurable rules via uploaded JSON / Markdown / properties file
