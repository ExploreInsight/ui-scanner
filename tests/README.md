# Tests

Bun's built-in test runner. Pure functions and parsers are tested in-process. The scanner is not yet tested with a live DOM — that's planned for V2.1 / V2.2 (after rule evaluation moves into the content script).

## Run

```bash
bun run test
```

## Files

- `compare.test.ts` — smoke tests for `rules/compare.ts` (pure function, no DOM).
- `fixtures/static-page.html` — small static page used for future scanner tests.
