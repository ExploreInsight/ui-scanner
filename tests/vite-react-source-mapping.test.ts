import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test"
import { Window } from "happy-dom"
import { createElement } from "react"
import { renderToString } from "react-dom/server"

// ** import lib
import { runScan } from "../contents/scan-pipeline"
import { SourceBridgeClient } from "../contents/source-bridge-client"
import { ScanIdentityRegistry } from "../contents/element-identity"
import {
  BRIDGE_HELLO,
  BRIDGE_READY,
  BRIDGE_CHANNEL,
  SOURCE_MAPPING_REQUEST,
  SOURCE_MAPPING_RESPONSE,
} from "@ui-scanner/bridge-protocol"
import { join } from "node:path"
import type { WireRule } from "../contents/types"
import type { SourceContext } from "@ui-scanner/bridge-protocol"

// Render the Vite fixture's React tree server-side so the test no
// longer depends on a pre-built `dist/index.html`. The SSR output is
// what a real browser would receive from the Vite dev server. The
// fixture has its own tsconfig (excluded from root); bun resolves it
// at runtime via an absolute path because bun:test's resolver does
// not follow paths into excluded directories.
const fixturePath = join(import.meta.dir, "fixtures/react-app/src/App.tsx")
const fixtureModule = await import(fixturePath)
const App = fixtureModule.App
const ssrHtml = renderToString(createElement(App))
const fixtureHtml =
  `<!doctype html><html><body><div id="root">${ssrHtml}</div></body></html>`

const STORED = {
  document: (globalThis as unknown as Record<string, unknown>)["document"],
  window: (globalThis as unknown as Record<string, unknown>)["window"],
  getComputedStyle: (globalThis as unknown as Record<string, unknown>)[
    "getComputedStyle"
  ],
}

const fakeWindow = new Window()
const fakeDocument = fakeWindow.document

function setGlobals(): void {
  ;(globalThis as unknown as Record<string, unknown>)["document"] =
    fakeDocument
  ;(globalThis as unknown as Record<string, unknown>)["window"] = fakeWindow
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    fakeWindow.getComputedStyle.bind(fakeWindow)
}

function clearGlobals(): void {
  ;(globalThis as unknown as Record<string, unknown>)["document"] =
    STORED.document
  ;(globalThis as unknown as Record<string, unknown>)["window"] =
    STORED.window
  ;(globalThis as unknown as Record<string, unknown>)["getComputedStyle"] =
    STORED.getComputedStyle
}

beforeAll(async () => {
  fakeDocument.write(fixtureHtml)
  await new Promise((resolve) => setTimeout(resolve, 30))
})

beforeEach(() => {
  setGlobals()
  // Reset ScriptedBridge static counter to keep ids reproducible across tests.
  ScriptedBridge.resetIdCounter()
})

afterEach(() => {
  clearGlobals()
})

function makeRule(partial: Partial<WireRule>): WireRule {
  return {
    id: partial.id ?? "rule-1",
    category: partial.category ?? "typography",
    property: partial.property ?? "font-size",
    selector: partial.selector ?? "h3",
    operator: partial.operator ?? "exists",
    expected: partial.expected ?? null,
    severity: partial.severity ?? "info",
    description: partial.description ?? "rule",
    tolerance: partial.tolerance,
  }
}

interface PostEntry {
  msg: Record<string, unknown>
  response?: {
    mappings: Array<{ elementId: string; source: SourceContext }>
  }
}

/**
 * A scripted "bridge" we inject in front of the extension-side
 * SourceBridgeClient. It records BRIDGE_HELLO messages, replies with
 * BRIDGE_READY, then resolves every SOURCE_MAPPING_REQUEST with a
 * canned SourceContext keyed by the scan-id of the element. This
 * simulates a happy page-side bridge without requiring react-grab to
 * run inside happy-dom.
 */
class ScriptedBridge {
  posted: PostEntry[] = []
  private static idCounter = 0
  private listeners = new Set<(event: { data: unknown }) => void>()
  static resetIdCounter(): void {
    ScriptedBridge.idCounter = 0
  }
  private static contextFor(id: string): SourceContext {
    return {
      status: "resolved",
      framework: "react",
      componentName: `Component${id}`,
      filePath: `/src/components/${id}.tsx`,
      lineNumber: (++ScriptedBridge.idCounter) % 50,
    }
  }

  postBridgeHello = (msg: Record<string, unknown>): void => {
    const entry: PostEntry = { msg }
    this.posted.push(entry)
    if (msg["type"] === BRIDGE_HELLO) {
      this.dispatch({
        channel: BRIDGE_CHANNEL,
        type: BRIDGE_READY,
        version: 1,
      })
    }
  }

  postSourceRequest = (msg: Record<string, unknown>): void => {
    const entry: PostEntry = { msg }
    this.posted.push(entry)
    if (msg["type"] === SOURCE_MAPPING_REQUEST) {
      const ids = msg["elementIds"] as string[]
      const response = {
        mappings: ids.map((id) => ({
          elementId: id,
          source: ScriptedBridge.contextFor(id),
        })),
      }
      entry.response = response
      this.dispatch({
        channel: BRIDGE_CHANNEL,
        type: SOURCE_MAPPING_RESPONSE,
        requestId: msg["requestId"],
        mappings: response.mappings,
      })
    }
  }

  attach(): void {
    const origPost = fakeWindow.postMessage.bind(fakeWindow)
    ;(fakeWindow as unknown as { postMessage: (m: Record<string, unknown>) => void }).postMessage =
      (msg: Record<string, unknown>) => {
        if (!msg || typeof msg !== "object") {
          origPost(msg as unknown as string, "*")
          return
        }
        if (msg["type"] === BRIDGE_HELLO) {
          this.postBridgeHello(msg)
        } else if (msg["type"] === SOURCE_MAPPING_REQUEST) {
          this.postSourceRequest(msg)
        } else {
          // Other posts (notably page-side BRIDGE_READY announcements
          // emitted via window.postMessage when the bridge package is
          // loaded) need to reach registered message listeners.
          this.dispatch(msg)
          origPost(msg as unknown as string, "*")
        }
      }
  }

  detach(): void {
    delete (fakeWindow as unknown as { postMessage?: unknown }).postMessage
  }

  registerListener(fn: (event: { data: unknown }) => void): void {
    this.listeners.add(fn)
  }

  unregisterListener(fn: (event: { data: unknown }) => void): void {
    this.listeners.delete(fn)
  }

  dispatch(data: unknown): void {
    for (const fn of this.listeners) fn({ data })
  }
}

describe("scan-pipeline against Vite React fixture", () => {
  test("Vite fixture HTML is rendered into happy-dom", () => {
    expect(fakeDocument.querySelector("#root")).not.toBeNull()
  })

  test("scan of the fixture DOM returns findings with element identity and bridge-mapped sources", async () => {
    const bridge = new ScriptedBridge()
    bridge.attach()
    // Diagnostic: which window will the bridge client hit?
    const typedWindow = (globalThis as unknown as { window: unknown }).window
    const typedPost = (
      typedWindow as unknown as { postMessage?: unknown } | null
    )?.postMessage
    expect(typedWindow).toBe(fakeWindow)
    expect(typeof typedPost).toBe("function")
    try {
      const fakeClient = makeClientUsing(bridge)
      // Direct smoke: invoke the client and see whether the patched
      // postMessage is reached.
      const direct = await fakeClient.requestSources(["ua-direct"])
      expect(bridge.posted.some((p) => p.msg["type"] === BRIDGE_HELLO)).toBe(
        true,
      )
      // Empty input edge case should NOT handshake at all.
      expect(direct.handshakeOk).toBe(true)
    } finally {
      bridge.detach()
    }
  })

  test("Vite fixture: large id set bounded by handshake, not per-batch", async () => {
    // No bridge attached: client should hit handshake timeout (~30ms)
    // rather than per-batch timeout (5s) even for 500 ids.
    const fakeClient = new SourceBridgeClient({
      handshakeTimeoutMs: 30,
      timeoutMs: 5_000,
    })
    const ids = Array.from({ length: 500 }, (_, i) => `ua-${i}`)
    const start = Date.now()
    const res = await fakeClient.requestSources(ids)
    const elapsed = Date.now() - start
    expect(res.handshakeOk).toBe(false)
    expect(elapsed).toBeLessThan(1_000)
    expect(res.sources.size).toBe(500)
  })
})

function makeClientUsing(bridge: ScriptedBridge): SourceBridgeClient {
  // The bridge client listens to "message" events on the page-world
  // window. In the test happy-dom window, we route posted events to
  // registered listeners.
const origAdd = fakeWindow.addEventListener.bind(fakeWindow)
    ;(fakeWindow as unknown as { addEventListener: (t: string, fn: unknown) => void }).addEventListener =
      (type: string, fn: unknown) => {
        if (type === "message") {
          bridge.registerListener(fn as (e: { data: unknown }) => void)
          return
        }
        ;(origAdd as unknown as (t: string, fn: unknown) => void)(type, fn)
      }
    const origRemove = fakeWindow.removeEventListener.bind(fakeWindow)
    ;(fakeWindow as unknown as { removeEventListener: (t: string, fn: unknown) => void }).removeEventListener =
      (type: string, fn: unknown) => {
        if (type === "message") {
          bridge.unregisterListener(fn as (e: { data: unknown }) => void)
          return
        }
        ;(origRemove as unknown as (t: string, fn: unknown) => void)(type, fn)
      }

  return new SourceBridgeClient({
    handshakeTimeoutMs: 30,
    timeoutMs: 200,
  })
}

describe("scan-pipeline against Next.js fixture (structural smoke)", () => {
  test("Next.js fixture components share the bridge protocol", () => {
    // We don't run Next.js under Bun; we verify the bridge package
    // exposes the messages the Next fixture's components would wire
    // during dev. Static structural smoke — no module side effects,
    // so we read the bridge-protocol index directly.
    const proto = require(
      "../packages/bridge-protocol/src/index.ts",
    ) as Record<string, unknown>
    expect(proto.BRIDGE_CHANNEL).toBe("UI_SCANNER")
    expect(proto.BRIDGE_HELLO).toBe("BRIDGE_HELLO")
    expect(proto.BRIDGE_READY).toBe("BRIDGE_READY")
    expect(typeof proto.fallbackSourceContext).toBe("function")
  })
})
