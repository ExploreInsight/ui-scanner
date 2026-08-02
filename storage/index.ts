// ** import types
import type { DesignRule } from "../rules/types"

// ** import lib
import { migrateRules } from "../rules/migrate-rule"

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
    const rawRules = result[STORAGE_KEYS.USER_RULES] as unknown
    if (Array.isArray(rawRules) && rawRules.length > 0) {
      const migrated = migrateRules(rawRules)
      if (migrated.length > 0) {
        return { source: "user", rules: migrated }
      }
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
