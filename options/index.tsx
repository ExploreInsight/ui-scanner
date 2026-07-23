// ** import types
import type { DesignRule } from "../rules/types"

// ** import lib
import {
  loadActiveRules,
  saveUserRules,
  clearUserRules,
} from "../storage"
import { parseRules, type DetectResult } from "./parse-rules"
import { validateRules, summarizeRules } from "./validate-rules"

// ** import styles
import "./tailwind.out.css"

import * as React from "react"
import { useEffect, useState } from "react"

function IndexOptions() {
  const [activeSource, setActiveSource] = useState<"default" | "user" | null>(null)
  const [activeCount, setActiveCount] = useState(0)
  const [parseResult, setParseResult] = useState<DetectResult | null>(null)
  const [validatedRules, setValidatedRules] = useState<DesignRule[]>([])
  const [validationErrors, setValidationErrors] = useState<
    { ruleId?: string; field?: string; message: string }[]
  >([])
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    void refreshActive()
  }, [])

  const refreshActive = async () => {
    const rs = await loadActiveRules()
    setActiveSource(rs.source)
    setActiveCount(rs.rules.length)
  }

  const handleFile = async (file: File) => {
    setBusy(true)
    setSavedAt(null)
    const text = await file.text()
    const result = parseRules(text, file.name, file.type)
    setParseResult(result)
    if (!result.parseError) {
      const validation = validateRules(result.rawRules)
      setValidatedRules(validation.rules)
      setValidationErrors(validation.errors)
    } else {
      setValidatedRules([])
      setValidationErrors([])
    }
    setBusy(false)
  }

  const handleSave = async () => {
    if (validatedRules.length === 0) return
    setBusy(true)
    try {
      await saveUserRules(validatedRules)
      await refreshActive()
      setSavedAt(Date.now())
    } catch (e) {
      setSavedAt(null)
      setErrorMessage(
        e instanceof Error ? e.message : "Save failed",
      )
    } finally {
      setBusy(false)
    }
  }

  const handleReset = async () => {
    if (!confirm("Clear your custom rules and use the bundled defaults?")) return
    setBusy(true)
    try {
      await clearUserRules()
      await refreshActive()
      setParseResult(null)
      setValidatedRules([])
      setValidationErrors([])
      setSavedAt(null)
    } catch (e) {
      setErrorMessage(
        e instanceof Error ? e.message : "Reset failed",
      )
    } finally {
      setBusy(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) void handleFile(file)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) void handleFile(file)
  }

  return (
    <div className="bg-gray-900 text-gray-100 min-h-screen p-6 font-sans">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-semibold text-gray-50 mb-2">
          UI Audit Settings
        </h1>
        <p className="text-sm text-gray-400 mb-6">
          Replace the bundled design rules with your own. Upload a JSON,
          Markdown, or .properties file. Leave empty to use defaults.
        </p>

        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors mb-4 ${
            dragOver
              ? "border-blue-400 bg-gray-800"
              : "border-gray-700 bg-gray-800/50"
          }`}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          <p className="text-sm text-gray-400 mb-3">
            Drop a rules file here, or
          </p>
          <label className="inline-block">
            <input
              type="file"
              accept=".json,.md,.markdown,.properties,.ini,.cfg"
              onChange={handleInputChange}
              className="hidden"
            />
            <span className="inline-block py-2 px-4 bg-blue-500 hover:bg-blue-600 text-white rounded-md text-sm font-medium cursor-pointer">
              Choose file
            </span>
          </label>
          <p className="text-xs text-gray-500 mt-3">
            .json, .md, or .properties
          </p>
        </div>

        {parseResult && (
          <div className="mb-4 p-4 bg-gray-800 rounded-lg border border-gray-700">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-medium text-gray-50">
                  Parsed as:{" "}
                  <span className="text-blue-400">{parseResult.format}</span>
                  {parseResult.parseError && (
                    <span className="ml-2 text-red-400">{parseResult.parseError}</span>
                  )}
                </p>
                {!parseResult.parseError && (
                  <p className="text-xs text-gray-400 mt-1">
                    {validatedRules.length} valid
                    {validationErrors.length > 0 &&
                      ` · ${validationErrors.length} error${validationErrors.length === 1 ? "" : "s"}`}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  className="py-1.5 px-3 bg-gray-700 hover:bg-gray-600 text-gray-300 border border-gray-600 rounded-md text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={() => {
                    setParseResult(null)
                    setValidatedRules([])
                    setValidationErrors([])
                  }}
                  disabled={busy}
                >
                  Clear
                </button>
                <button
                  className="py-1.5 px-3 bg-blue-500 hover:bg-blue-600 text-white rounded-md text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={handleSave}
                  disabled={busy || validatedRules.length === 0}
                >
                  {busy ? "Saving…" : "Save rules"}
                </button>
              </div>
            </div>

            {validatedRules.length > 0 && (
              <pre className="text-xs text-gray-300 font-mono whitespace-pre-wrap break-words bg-gray-900 p-3 rounded border border-gray-700 max-h-48 overflow-y-auto">
                {summarizeRules(validatedRules)}
              </pre>
            )}

            {validationErrors.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-medium text-red-400 mb-1">
                  Validation errors:
                </p>
                <ul className="text-xs text-red-300 space-y-0.5 max-h-32 overflow-y-auto">
                  {validationErrors.map((err, i) => (
                    <li key={i}>
                      {err.ruleId && (
                        <span className="text-red-200">{err.ruleId}</span>
                      )}
                      {err.field && (
                        <span className="text-gray-400"> · {err.field}</span>
                      )}
                      : {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-50">
                Using:{" "}
                <span
                  className={
                    activeSource === "user" ? "text-blue-400" : "text-gray-400"
                  }
                >
                  {activeSource === "user" ? "your rules" : "default rules"}
                </span>{" "}
                <span className="text-gray-400">({activeCount})</span>
              </p>
              {savedAt && (
                <p className="text-xs text-green-400 mt-1">
                  Saved. New scans will use these rules.
                </p>
              )}
              {errorMessage && (
                <p className="text-xs text-red-400 mt-1">
                  Error: {errorMessage}
                </p>
              )}
            </div>
            <button
              className={
                activeSource === "user"
                  ? "py-1.5 px-3 bg-red-600 hover:bg-red-500 text-white border border-red-700 rounded-md text-xs font-medium"
                  : "py-1.5 px-3 bg-gray-800 text-gray-500 border border-gray-700 rounded-md text-xs cursor-not-allowed"
              }
              onClick={handleReset}
              disabled={busy || activeSource !== "user"}
            >
              Reset to defaults
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const mount = () => {
  const root = document.getElementById("__plasmo")
  if (!root) return
  import("react-dom/client").then(({ createRoot }) => {
    createRoot(root).render(<IndexOptions />)
  })
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount)
} else {
  mount()
}

export default IndexOptions
