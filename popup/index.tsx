// ** import types
import type { AuditReport, AuditFinding, ScanError } from "../rules/types"
import type { GroupBy, SourceGroup } from "../report/group-findings"

// ** import lib
import { loadActiveRules } from "../storage"
import { formatMarkdown } from "../report/format-markdown"
import { formatPrompt } from "../report/format-prompt"
import { formatRaw } from "../report/format-raw"
import { copyToClipboard } from "../report/clipboard"
import { ruleToWire } from "../contents/types"
import {
  countDuplicatesByRule,
  groupFailedFindings,
  summarizeSourceResolution,
} from "../report/group-findings"

// ** import styles
import "./tailwind.out.css"

import React, { type ReactElement, useState } from "react"
import { createRoot } from "react-dom/client"

const GROUP_OPTIONS: Array<{ value: GroupBy; label: string }> = [
  { value: "component", label: "Component" },
  { value: "file", label: "File" },
  { value: "rule", label: "Rule" },
]

function IndexPopup() {
  const [report, setReport] = useState<AuditReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<ScanError | null>(null)
  const [copied, setCopied] = useState<"raw" | "markdown" | "prompt" | null>(null)
  const [groupBy, setGroupBy] = useState<GroupBy>("component")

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
      if (!tabId) {
        throw { code: "NO_ACTIVE_TAB", message: "No active tab found" } satisfies ScanError
      }

      const response = await chrome.tabs.sendMessage(tabId, {
        type: "SCAN_PAGE",
        rules: active.rules.map(ruleToWire),
      })

      if (!response || !response.report) {
        throw {
          code: "CONTENT_SCRIPT_MISSING",
          message:
            "No response from content script. Is the extension active on this page?",
        } satisfies ScanError
      }
      if (response.error) {
        throw response.error
      }

      setReport(response.report as AuditReport)
    } catch (e) {
      if (
        typeof e === "object" &&
        e !== null &&
        "code" in e &&
        "message" in e
      ) {
        setError(e as ScanError)
      } else {
        setError({
          code: "SCAN_FAILED",
          message: e instanceof Error ? e.message : "Scan failed",
        })
      }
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
    setCopied(format)
    setTimeout(() => setCopied(null), 2000)
  }

  const passCount = report?.summary.passed ?? 0
  const failCount = report?.summary.failed ?? 0
  const errors = report?.summary.errors ?? 0
  const warnings = report?.summary.warnings ?? 0

  const groups: SourceGroup[] = report
    ? groupFailedFindings(report, groupBy)
    : []

  const sourceSummary = report ? summarizeSourceResolution(report) : null
  const duplicates = report ? countDuplicatesByRule(report) : []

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
          <span className="mr-1">&#9888;</span> {error.message}
          <span className="ml-2 text-[10px] font-mono uppercase text-red-300">
            [{error.code}]
          </span>
        </div>
      )}


      {report && report.errors.length > 0 && (
        <div className="mt-3 flex flex-col gap-1">
          {report.errors.map((err, i) => (
            <div
              key={`${err.code}-${i}`}
              className="px-3 py-2 bg-red-900/60 border border-red-800 rounded-md text-[12px] text-red-300"
            >
              <span className="font-mono uppercase text-[10px] mr-2 text-red-200">
                [{err.code}]
              </span>
              {err.message}
              {err.detail && (
                <span className="block text-[10px] text-red-400 mt-0.5">
                  {err.detail}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {report && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2 mb-2">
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

          {sourceSummary && sourceSummary.total > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-gray-800 text-purple-300">
                {sourceSummary.resolved} sources resolved
              </span>
              {sourceSummary.partial > 0 && (
                <span className="px-2 py-0.5 rounded bg-gray-800 text-purple-300">
                  {sourceSummary.partial} partial
                </span>
              )}
              <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-400">
                {sourceSummary.unavailable} unavailable
              </span>
              {sourceSummary.error > 0 && (
                <span className="px-2 py-0.5 rounded bg-gray-800 text-red-400">
                  {sourceSummary.error} error
                </span>
              )}
            </div>
          )}

          <div className="flex gap-2 mb-3">
            <button
              className="flex-1 py-1.5 px-3 bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 rounded-md text-xs cursor-pointer"
              onClick={() => handleCopy("raw")}
            >
              {copied === "raw" ? "Copied!" : "Copy Raw"}
            </button>
            <button
              className="flex-1 py-1.5 px-3 bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 rounded-md text-xs cursor-pointer"
              onClick={() => handleCopy("markdown")}
            >
              {copied === "markdown" ? "Copied!" : "Copy Markdown"}
            </button>
            <button
              className="flex-1 py-1.5 px-3 bg-blue-900 hover:bg-blue-800 text-blue-300 border border-blue-500 rounded-md text-xs cursor-pointer"
              onClick={() => handleCopy("prompt")}
            >
              {copied === "prompt" ? "Copied!" : "Copy Coding Agent"}
            </button>
          </div>

          {failCount > 0 && (
            <>
              <div className="flex items-center gap-2 mb-3 text-[11px]">
                <span className="text-gray-400">Group by:</span>
                {GROUP_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    className={`px-2 py-0.5 rounded border ${
                      groupBy === opt.value
                        ? "bg-blue-900 border-blue-500 text-blue-200"
                        : "bg-gray-800 border-gray-700 text-gray-400 hover:text-gray-200"
                    }`}
                    onClick={() => setGroupBy(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {duplicates.length > 0 && duplicates[0]!.count > 1 && (
                <div className="mb-3 px-2 py-1.5 bg-gray-800 rounded-md text-[11px] text-gray-400">
                  <span className="text-yellow-400">Top duplicates:</span>{" "}
                  {duplicates
                    .slice(0, 3)
                    .map((d, i) => (
                      <span key={d.ruleId}>
                        {i > 0 ? ", " : ""}
                        <code className="font-mono text-gray-200">{d.ruleId}</code>
                        {" ×" + d.count}
                      </span>
                    ))}
                </div>
              )}

              <div className="flex flex-col gap-3">
                {groups.map((group) => (
                  <FindingGroup
                    key={group.key}
                    group={group}
                    report={report}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function FindingGroup({
  group,
  report,
}: {
  group: SourceGroup
  report: AuditReport
}) {
  const heading =
    group.filePath || group.componentName
      ? `${group.componentName ?? ""}${group.componentName && group.filePath ? " — " : ""}${group.filePath ?? ""}${group.lineNumber ? `:${group.lineNumber}` : ""}`.trim()
      : group.key

  return (
    <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-2.5">
      <div className="flex items-center justify-between mb-2">
        <div className="font-mono text-[12px] text-purple-300 truncate" title={heading}>
          {heading || "(no source)"}
        </div>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-900 text-gray-300">
          {group.findings.length}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        {group.findings.map((finding) => (
          <FindingCard
            key={finding.findingId}
            finding={finding}
            report={report}
          />
        ))}
      </div>
    </div>
  )
}

function FindingCard({
  finding,
  report,
}: {
  finding: AuditFinding
  report: AuditReport
}) {
  void report
  return (
    <div
      className={`p-2 rounded-md border bg-gray-900 ${
        finding.severity === "error"
          ? "border-red-800"
          : finding.severity === "warning"
            ? "border-yellow-800"
            : "border-gray-700"
      }`}
    >
      <div className="flex justify-between items-center mb-1 gap-2">
        <span
          className="font-mono text-[11px] text-blue-400 truncate flex-1"
          title={finding.element?.cssPath ?? finding.ruleId}
        >
          {finding.element?.cssPath ?? finding.ruleId}
        </span>
        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-gray-700 text-gray-300 flex-shrink-0">
          {finding.severity}
        </span>
      </div>
      <div className="text-[12px] text-gray-300 mb-1">{finding.description}</div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-400">
        <span>
          Expected:{" "}
          <code className="font-mono text-gray-200 bg-gray-800 px-1 py-0.5 rounded">
            {formatValue(finding.expected)}
          </code>
        </span>
        <span>
          Actual:{" "}
          <code className="font-mono text-gray-200 bg-gray-800 px-1 py-0.5 rounded">
            {finding.actual ?? "null"}
          </code>
        </span>
        <span className="font-mono text-[10px] text-gray-500 truncate" title={finding.findingId}>
          {finding.findingId}
        </span>
      </div>
    </div>
  )
}

function formatValue(value: unknown): string {
  if (typeof value === "string") return value
  if (typeof value === "number") return String(value)
  if (value instanceof RegExp) return value.source
  if (Array.isArray(value)) return value.join(", ")
  if (typeof value === "object" && value !== null) {
    return JSON.stringify(value)
  }
  return String(value)
}

const mount = () => {
  const root = document.getElementById("__plasmo")
  if (!root) return
  const reactRoot = (window as unknown as { PlasmoCSUIMount?: { mount: (el: Element, c: ReactElement) => void } }).PlasmoCSUIMount
  if (reactRoot?.mount) {
    reactRoot.mount(root, <IndexPopup />)
  } else {
    createRoot(root).render(<IndexPopup />)
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount)
} else {
  mount()
}

export default IndexPopup
