// ** import types
import type { AuditReport } from "../rules/types"

export function formatRaw(report: AuditReport): string {
  // Custom replacer: emit RegExp instances as JS-literal `"/source/flags"`
  // so they survive JSON.stringify (default drops RegExp to "{}").
  return JSON.stringify(report, (_key, value) => {
    if (value instanceof RegExp) {
      return `/${value.source}/${value.flags}`
    }
    return value
  }, 2)
}
