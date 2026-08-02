// ** import types
import type { DriftReport } from "../rules/types"

// ** import lib
import { loadActiveRules } from "../storage"
import { formatMarkdown } from "../report/format-markdown"
import { formatPrompt } from "../report/format-prompt"
import { formatRaw } from "../report/format-raw"
import { copyToClipboard } from "../report/clipboard"
import { ruleToWire } from "../contents/types"

// ** import styles
import "./tailwind.out.css"

import * as React from "react"
import { useState } from "react"

function IndexPopup() {
  const [report, setReport] = useState<DriftReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const openSettings = () => {
    chrome.runtime.openOptionsPage()
  }

  const handleScan = async () => {
    setLoading(true)
    setError(null)
    setReport(null)

    try {
      const active = await loadActiveRules()
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
      const tabId = tabs[0]?.id
      if (!tabId) throw new Error("No active tab found")

      const response = await chrome.tabs.sendMessage(tabId, {
        type: "SCAN_PAGE",
        rules: active.rules.map(ruleToWire),
      })

      if (!response || !response.report) {
        throw new Error(
          "No response from content script. Is the extension active on this page?",
        )
      }

      setReport(response.report)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed")
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = async (format: "raw" | "markdown" | "prompt") => {
    if (!report) return

    let text: string
    switch (format) {
      case "raw":
        text = formatRaw(report)
        break
      case "markdown":
        text = formatMarkdown(report)
        break
      case "prompt":
        text = formatPrompt(report)
        break
    }

    await copyToClipboard(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const passCount = report ? report.results.filter((r) => r.passed).length : 0
  const failCount = report ? report.results.filter((r) => !r.passed).length : 0
  const errors = report ? report.results.filter((r) => r.severity === "error" && !r.passed).length : 0
  const warnings = report ? report.results.filter((r) => r.severity === "warning" && !r.passed).length : 0

  return (
    <div className="bg-gray-900 text-gray-100 p-4 min-h-screen font-sans">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-gray-50 m-0">UI Audit</h1>
        <button
          className="text-gray-400 hover:text-blue-400 text-lg leading-none px-2 py-1 rounded transition-colors"
          onClick={openSettings}
          aria-label="Open settings"
          title="Open settings"
        >
          &#9881;
        </button>
      </div>

      <button
        className="w-full py-2.5 px-4 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-500 disabled:cursor-not-allowed text-white border-none rounded-lg text-sm font-medium cursor-pointer transition-colors"
        onClick={handleScan}
        disabled={loading}
      >
        {loading ? "Scanning..." : "Scan Page"}
      </button>

      {error && (
        <div className="mt-3 px-3 py-2 bg-red-900 rounded-md text-[13px] text-red-400">
          <span className="mr-1">&#9888;</span> {error}
        </div>
      )}

      {report && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-green-900 text-green-400">
              {passCount} passed
            </span>
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-red-900 text-red-400">
              {failCount} failed
            </span>
            {errors > 0 && (
              <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-red-900 text-red-400">
                {errors} errors
              </span>
            )}
            {warnings > 0 && (
              <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-yellow-900 text-yellow-400">
                {warnings} warnings
              </span>
            )}
          </div>

          <div className="flex gap-2 mb-3">
            <button
              className="flex-1 py-1.5 px-3 bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 rounded-md text-xs cursor-pointer"
              onClick={() => handleCopy("raw")}
            >
              Copy Raw
            </button>
            <button
              className="flex-1 py-1.5 px-3 bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 rounded-md text-xs cursor-pointer"
              onClick={() => handleCopy("markdown")}
            >
              Copy Markdown
            </button>
            <button
              className="flex-1 py-1.5 px-3 bg-blue-900 hover:bg-blue-800 text-blue-300 border border-blue-500 rounded-md text-xs cursor-pointer"
              onClick={() => handleCopy("prompt")}
            >
              Copy AI Prompt
            </button>
          </div>

          {copied && (
            <div className="text-center py-1 px-2 bg-green-900 text-green-400 rounded-md text-xs mb-3">
              Copied!
            </div>
          )}

          <div className="flex flex-col gap-2">
            {report.results
              .filter((r) => !r.passed)
              .slice(0, 20)
              .map((result) => (
                <div
                  key={result.ruleId}
                  className={`p-2.5 rounded-lg border bg-gray-800 ${
                    result.severity === "error"
                      ? "border-red-800"
                      : result.severity === "warning"
                        ? "border-yellow-800"
                        : "border-gray-700"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-mono text-xs text-blue-400 truncate" title={result.element?.cssPath ?? result.selector}>
                      {result.element?.cssPath ?? result.selector}
                    </span>
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-gray-700 text-gray-300">
                      {result.severity}
                    </span>
                  </div>
                  <div className="text-[13px] text-gray-300 mb-1.5">{result.description}</div>
                  <div className="flex gap-3 text-xs text-gray-400">
                    <span>
                      Expected: <code className="font-mono text-gray-200 bg-gray-900 px-1 py-0.5 rounded">{result.expected}</code>
                    </span>
                    <span>
                      Actual: <code className="font-mono text-gray-200 bg-gray-900 px-1 py-0.5 rounded">{result.actual ?? "null"}</code>
                    </span>
                  </div>
                  {result.source && result.source.status !== "unavailable" && (
                    <div className="mt-1.5 text-xs text-gray-400 font-mono">
                      <span className="text-purple-400">{result.source.componentName ?? "unknown"}</span>
                      {result.source.filePath && (
                        <span className="text-gray-300"> @ {result.source.filePath}{result.source.lineNumber ? `:${result.source.lineNumber}` : ""}</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}

const mount = () => {
  const root = document.getElementById("__plasmo")
  if (!root) return
  const reactRoot = (window as unknown as { PlasmoCSUIMount?: { mount: (el: Element, c: React.ReactElement) => void } }).PlasmoCSUIMount
  if (reactRoot?.mount) {
    reactRoot.mount(root, <IndexPopup />)
  } else {
    import("react-dom/client").then(({ createRoot }) => {
      createRoot(root).render(<IndexPopup />)
    })
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount)
} else {
  mount()
}

export default IndexPopup
