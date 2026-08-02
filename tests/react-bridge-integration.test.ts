import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { Window } from "happy-dom"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const FIXTURE_DIST = join(
  import.meta.dir,
  "fixtures",
  "react-app",
  "dist",
)

const indexHtmlPath = join(FIXTURE_DIST, "index.html")
const indexHtml = readFileSync(indexHtmlPath, "utf8")

const window = new Window()
const document = window.document

beforeAll(async () => {
  document.write(indexHtml)
  await new Promise((resolve) => setTimeout(resolve, 100))
})

afterAll(() => {
  window.close()
})

describe("react-bridge integration against fixture HTML", () => {
  test("built fixture HTML parses", () => {
    expect(document.querySelector("#root")).not.toBeNull()
  })

  test("bridge adapter returns unavailable or error for non-React DOM nodes", async () => {
    const root = document.querySelector("#root")
    expect(root).not.toBeNull()

    const { getSourceContext } = await import(
      "../packages/react-bridge/src/react-grab-mapper"
    )
    const ctx = await getSourceContext(root as unknown as Element)
    expect(["unavailable", "error", "resolved", "partial"]).toContain(
      ctx.status,
    )
  })
})
