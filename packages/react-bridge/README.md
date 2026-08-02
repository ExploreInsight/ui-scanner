# @ui-scanner/react-bridge

Page-side bridge that maps DOM elements to React source context using [`react-grab/primitives`](https://github.com/aidenybai/react-grab/blob/main/packages/react-grab/src/primitives.ts).

This package is **dev-only**. A React project installs it and initialises it during development:

```ts
if (import.meta.env.DEV) {
  import("@ui-scanner/react-bridge")
}
```

## What it does today (V2.4 spike)

- Exposes `getSourceContext(el: Element): Promise<SourceContext>` — wraps `getElementContext` + `isElementGrabbable` from `react-grab/primitives`.
- Maps `react-grab`'s `ReactGrabElementContext` to our `SourceContext` shape (resolved / partial / unavailable / error).
- Never sends data anywhere. Pure in-page evaluation. No backend, no telemetry.

## What is NOT yet wired (V2.5)

- The `window.postMessage` listener that responds to `SOURCE_MAPPING_REQUEST` envelopes from the extension's content script.
- The shared protocol package `@ui-scanner/bridge-protocol` (currently inlined as `BridgeMessageEnvelope` types).

## Manual verification

```bash
cd tests/fixtures/react-app
bun install
bun run dev   # opens http://localhost:5173
```

In another terminal:

```bash
bun run --filter @ui-scanner/react-bridge typecheck
```

To prove the bridge end-to-end inside the fixture app, see `tests/fixtures/react-app/src/probe.ts` (a dev-only script that mounts the bridge and dumps results to the console).

## Limitations

- `react-grab/primitives` depends on React internals (via `bippy`). Source locations are available in the npm-published production build but only when React's component stack is preserved.
- The adapter is **not** responsible for messaging. V2.5 wires the postMessage protocol.
- No automatic React app instrumentation. The user opts in by importing the package during dev.

## Why the adapter exists

Without an adapter boundary, react-grab types and Fiber objects would leak into the core scanner. By funnelling everything through `getSourceContext`, we get a stable `SourceContext` shape that the content script can serialise and ship back to the popup — no Fiber, no internals, no React-grab types.
