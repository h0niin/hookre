import type { SavedHook } from "../types/webhook";

export const HOOKS_STORAGE_KEY = "webhookInspector.hooks";

function normalizeEntry(entry: unknown): SavedHook | null {
  if (typeof entry === "string" && entry.trim()) {
    return { id: entry.trim(), addedAt: new Date().toISOString() };
  }
  if (
    typeof entry === "object" &&
    entry !== null &&
    "id" in entry &&
    typeof (entry as { id: unknown }).id === "string"
  ) {
    const id = (entry as { id: string }).id.trim();
    if (!id) return null;
    const addedAt =
      "addedAt" in entry && typeof (entry as { addedAt: unknown }).addedAt === "string"
        ? (entry as { addedAt: string }).addedAt
        : new Date().toISOString();
    return { id, addedAt };
  }
  return null;
}

export function loadSavedHooks(): SavedHook[] {
  try {
    const raw = window.localStorage.getItem(HOOKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: SavedHook[] = [];
    for (const item of parsed) {
      const normalized = normalizeEntry(item);
      if (normalized && !seen.has(normalized.id)) {
        seen.add(normalized.id);
        result.push(normalized);
      }
    }
    return result;
  } catch {
    return [];
  }
}

export function persistSavedHooks(hooks: SavedHook[]): void {
  try {
    window.localStorage.setItem(HOOKS_STORAGE_KEY, JSON.stringify(hooks));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function upsertSavedHook(hooks: SavedHook[], hookId: string): SavedHook[] {
  const existing = hooks.find((hook) => hook.id === hookId);
  const entry: SavedHook = existing ?? { id: hookId, addedAt: new Date().toISOString() };
  return [entry, ...hooks.filter((hook) => hook.id !== hookId)];
}

export function removeSavedHook(hooks: SavedHook[], hookId: string): SavedHook[] {
  return hooks.filter((hook) => hook.id !== hookId);
}
