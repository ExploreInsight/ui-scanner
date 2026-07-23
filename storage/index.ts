// ** import types
import type { DesignRule } from "../rules/types"

const STORAGE_KEYS = {
  RULE_OVERRIDES: "ui-audit-rule-overrides",
} as const

export async function loadRuleOverrides(): Promise<Partial<DesignRule>[]> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.RULE_OVERRIDES)
    return result[STORAGE_KEYS.RULE_OVERRIDES] ?? []
  } catch {
    return []
  }
}

export async function saveRuleOverrides(rules: Partial<DesignRule>[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.RULE_OVERRIDES]: rules })
}

export async function clearRuleOverrides(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.RULE_OVERRIDES)
}
