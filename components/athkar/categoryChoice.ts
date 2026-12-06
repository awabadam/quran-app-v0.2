import { ATHKAR_CATEGORIES, type AthkarCategory } from "@/lib/athkarProgress";

/**
 * Which category the Today view opens on.
 *
 * 1. A category the user picked in this tab session (sessionStorage) wins.
 * 2. Otherwise the local time of day suggests one: morning after Fajr,
 *    evening from Asr to Maghrib, sleep late at night.
 * 3. Between those windows, the category used last (localStorage).
 *
 * Read only in effects: it depends on the clock and on storage.
 */

const SESSION_KEY = "athkar-category-chosen";
const LAST_KEY = "athkar-last-category";

const isCategory = (v: unknown): v is AthkarCategory =>
  typeof v === "string" && (ATHKAR_CATEGORIES as readonly string[]).includes(v);

export function categoryForHour(hour: number): AthkarCategory | null {
  if (hour >= 4 && hour < 12) return "morning";
  if (hour >= 15 && hour < 20) return "evening";
  if (hour >= 21 || hour < 4) return "sleep";
  return null;
}

function read(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}

export function initialCategory(now: Date = new Date()): AthkarCategory {
  const chosen = read(() => sessionStorage, SESSION_KEY);
  if (isCategory(chosen)) return chosen;
  const byTime = categoryForHour(now.getHours());
  if (byTime) return byTime;
  const last = read(() => localStorage, LAST_KEY);
  return isCategory(last) ? last : "morning";
}

/** An explicit choice: sticks for this session and becomes the "last used". */
export function rememberCategory(category: AthkarCategory) {
  try {
    sessionStorage.setItem(SESSION_KEY, category);
  } catch {
    // Storage unavailable
  }
  rememberLastUsed(category);
}

/** Used (e.g. recited) without being picked: only the fallback remembers it. */
export function rememberLastUsed(category: AthkarCategory) {
  try {
    localStorage.setItem(LAST_KEY, category);
  } catch {
    // Storage unavailable
  }
}
