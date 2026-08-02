// ** import types
import type { SourceContext } from "@ui-scanner/bridge-protocol"

// ** import lib
import {
  getElementContext,
  isElementGrabbable,
} from "react-grab/primitives"

interface ReactGrabContext {
  componentName?: string | null
  filePath?: string | null
  lineNumber?: number | null
  columnNumber?: number | null
  stackString?: string
}

export async function getSourceContext(
  el: Element,
): Promise<SourceContext> {
  try {
    if (!isElementGrabbable(el)) {
      return { status: "unavailable" }
    }

    const ctx = (await getElementContext(el)) as unknown as ReactGrabContext

    const hasName = typeof ctx.componentName === "string" && ctx.componentName.length > 0
    const hasFile = typeof ctx.filePath === "string" && ctx.filePath.length > 0

    if (!hasName && !hasFile) {
      return { status: "unavailable" }
    }

    const result: SourceContext = {
      status: hasName && hasFile ? "resolved" : "partial",
      framework: "react",
      componentName: ctx.componentName ?? null,
      filePath: ctx.filePath ?? null,
    }

    if (typeof ctx.lineNumber === "number") {
      result.lineNumber = ctx.lineNumber
    }
    if (typeof ctx.columnNumber === "number") {
      result.columnNumber = ctx.columnNumber
    }
    if (typeof ctx.stackString === "string" && ctx.stackString.length > 0) {
      result.componentStack = ctx.stackString
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
    }

    return result
  } catch (e) {
    return {
      status: "error",
      errorMessage: e instanceof Error ? e.message : String(e),
    }
  }
}

export function isElementInReactTree(el: Element): boolean {
  try {
    return isElementGrabbable(el)
  } catch {
    return false
  }
}
