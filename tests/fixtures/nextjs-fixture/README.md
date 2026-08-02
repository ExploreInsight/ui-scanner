# Next.js fixture

Dev-only Next.js page that exercises the same components as the Vite fixture
(`PageHeader`, `ProductCard`, `PrimaryButton`) with the same intentional
guardrail violations.

## Run

```bash
bun install
bun run dev   # http://localhost:3000
```

## Note

This is a **structural stub** — not part of automated V2.7 verification. The
Next.js runtime + bridge integration is exercised manually. The Vite fixture
in `../react-app/` is the one covered by automated build checks.
