import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import "./styles.css"

const container = document.getElementById("root")
if (!container) throw new Error("Missing #root")

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.DEV) {
  import("@ui-scanner/react-bridge")
    .then((mod) => {
      ;(window as unknown as { __uiScannerBridge: typeof mod }).__uiScannerBridge = mod
      console.info("[ui-scanner] react-bridge loaded", Object.keys(mod))
    })
    .catch((e) => {
      console.warn("[ui-scanner] bridge load failed", e)
    })
}
