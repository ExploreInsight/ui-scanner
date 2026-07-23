// ** import types
import type { DesignRule } from "../rules/types"

// ** import constants
import { DEFAULT_RULES } from "../rules/default-rules"

const STORAGE_KEYS = {
  USER_RULES: "ui-audit-user-rules",
} as const

export type RuleSource = "default" | "user"

export interface RuleSet {
  source: RuleSource
  rules: DesignRule[]
}

export async function loadActiveRules(): Promise<RuleSet> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.USER_RULES)
    const userRules = result[STORAGE_KEYS.USER_RULES] as DesignRule[] | undefined
    if (Array.isArray(userRules) && userRules.length > 0) {
      return { source: "user", rules: userRules }
    }
  } catch {
    // fall through to defaults
  }
  return { source: "default", rules: [...DEFAULT_RULES] }
}

export async function saveUserRules(rules: DesignRule[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.USER_RULES]: rules })
}

export async function clearUserRules(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.USER_RULES)
}
