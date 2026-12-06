import athkarData from "@/lib/athkar_data.json";
import { formatLocalDate, getTodayKey, type CompletionLog } from "@/lib/streaks";

/**
 * Athkar progress storage.
 *
 * - `athkar-progress`: today's tap counts, keyed per category + thikr
 *   (`morning:2`), with the day stored inside the value so a restored backup
 *   can never pass yesterday's counts off as today's.
 * - `athkar-history`: one summary per day and category, capped to a year.
 *
 * The old shared map (`athkar-counts` + `athkar-counts-date`) keyed counts by
 * thikr id alone, and ids repeat across categories, so it can't be attributed
 * to a category. It only ever held today's taps; it is discarded on load.
 */

export const PROGRESS_KEY = "athkar-progress";
export const HISTORY_KEY = "athkar-history";
const LEGACY_KEYS = ["athkar-counts", "athkar-counts-date"];
const HISTORY_MAX_DAYS = 365;

export const ATHKAR_CATEGORIES = ["morning", "evening", "sleep", "prayer"] as const;
export type AthkarCategory = (typeof ATHKAR_CATEGORIES)[number];

export interface Thikr {
  id: number;
  text: string;
  count: number;
}

export const ATHKAR_BY_CATEGORY = athkarData as unknown as Record<AthkarCategory, Thikr[]>;

export type Counts = Record<string, number>;

export interface CategoryDay {
  done: number;
  total: number;
  taps: number;
}

export type DayHistory = Partial<Record<AthkarCategory, CategoryDay>>;
export type History = Record<string, DayHistory>;

export const progressKey = (category: string, id: number) => `${category}:${id}`;

function readJSON(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable
  }
}

/** Today's counts; anything saved on an earlier day (or in the old format) is dropped. */
export function loadTodayCounts(): Counts {
  if (typeof window === "undefined") return {};
  try {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
  const saved = readJSON(PROGRESS_KEY) as { date?: unknown; counts?: unknown } | null;
  if (!saved || saved.date !== getTodayKey() || typeof saved.counts !== "object" || !saved.counts) {
    return {};
  }
  const counts: Counts = {};
  for (const [k, v] of Object.entries(saved.counts as Record<string, unknown>)) {
    if (typeof v === "number" && v > 0) counts[k] = v;
  }
  return counts;
}

export function summarizeCategory(category: AthkarCategory, counts: Counts): CategoryDay {
  const list = ATHKAR_BY_CATEGORY[category];
  let done = 0;
  let taps = 0;
  for (const w of list) {
    const c = Math.min(counts[progressKey(category, w.id)] || 0, w.count);
    taps += c;
    if (c >= w.count) done++;
  }
  return { done, total: list.length, taps };
}

export function loadHistory(): History {
  if (typeof window === "undefined") return {};
  const h = readJSON(HISTORY_KEY);
  return h && typeof h === "object" && !Array.isArray(h) ? (h as History) : {};
}

/**
 * Save today's counts and fold them into today's history entry. Reads history
 * fresh from storage and replaces only `date`, so nothing else is clobbered.
 */
export function persistDay(date: string, counts: Counts) {
  if (typeof window === "undefined") return;
  writeJSON(PROGRESS_KEY, { date, counts });

  const history = loadHistory();
  const day: DayHistory = {};
  for (const cat of ATHKAR_CATEGORIES) {
    const s = summarizeCategory(cat, counts);
    if (s.taps > 0) day[cat] = s;
  }
  if (Object.keys(day).length > 0) history[date] = day;
  else delete history[date];

  const dates = Object.keys(history).sort();
  for (const d of dates.slice(0, Math.max(0, dates.length - HISTORY_MAX_DAYS))) {
    delete history[d];
  }
  writeJSON(HISTORY_KEY, history);
}

export interface DaySummary {
  date: string;
  done: number;
  total: number;
  taps: number;
  /** Categories with every thikr completed that day */
  fullCategories: number;
}

const GRAND_TOTAL = ATHKAR_CATEGORIES.reduce((n, c) => n + ATHKAR_BY_CATEGORY[c].length, 0);
const FULL_TAPS = Object.fromEntries(
  ATHKAR_CATEGORIES.map((c) => [c, ATHKAR_BY_CATEGORY[c].reduce((n, w) => n + w.count, 0)])
) as Record<AthkarCategory, number>;

/**
 * Per-day totals for the last `days` days (oldest first). Past days recorded only
 * in the streak log (before history existed) count their completed categories in full.
 */
export function summarizeDays(history: History, log: CompletionLog, days: number): DaySummary[] {
  const out: DaySummary[] = [];
  const today = getTodayKey();
  const cursor = new Date();
  cursor.setDate(cursor.getDate() - (days - 1));
  for (let i = 0; i < days; i++) {
    const date = formatLocalDate(cursor);
    const entry = history[date] ?? {};
    // Today is always live from history, never inferred from the streak log.
    const completed = date === today ? {} : log[date] ?? {};
    let done = 0;
    let taps = 0;
    let fullCategories = 0;
    for (const cat of ATHKAR_CATEGORIES) {
      const total = ATHKAR_BY_CATEGORY[cat].length;
      const e = entry[cat] ?? (completed[cat] ? { done: total, total, taps: FULL_TAPS[cat] } : null);
      if (!e) continue;
      done += Math.min(e.done, total);
      taps += e.taps;
      if (e.done >= total) fullCategories++;
    }
    out.push({ date, done, total: GRAND_TOTAL, taps, fullCategories });
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}
