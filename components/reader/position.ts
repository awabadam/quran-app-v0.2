"use client";
import { useSyncExternalStore } from "react";

/**
 * Where the reader is, as the view on screen reports it: the phone chrome (surah and juz
 * chips, the position pill, the page scrubber) follows the page or verse in view rather
 * than the route, as a printed mushaf's running head does.
 */
export type ReaderPosition = {
  /** Mushaf page in view (Pages, Book) or holding the first verse in view (Lines). */
  page?: number;
  /** Surah and juz the page (or verse) opens in. */
  surahId?: number;
  juz?: number;
  hizb?: number;
  /** Global rub' al-hizb number (1–240); its quarter within the hizb is (rub - 1) % 4. */
  rub?: number;
  /** First verse in view, e.g. "18:98". */
  verseKey?: string;
};

let position: ReaderPosition = {};
const listeners = new Set<() => void>();

export function setReaderPosition(next: ReaderPosition) {
  const keys = new Set([...Object.keys(position), ...Object.keys(next)]) as Set<keyof ReaderPosition>;
  if ([...keys].every((k) => position[k] === next[k])) return;
  position = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useReaderPosition() {
  return useSyncExternalStore(subscribe, () => position, () => position);
}

/** Message keys (mushaf namespace) for "Hizb n" and its quarters. */
export function hizbLabel(hizb?: number, rub?: number): { key: "hizb" | "quarter" | "half" | "threeQuarters"; n: number } | null {
  if (!hizb) return null;
  const q = rub ? (rub - 1) % 4 : 0;
  return { key: (["hizb", "quarter", "half", "threeQuarters"] as const)[q], n: hizb };
}

/**
 * "Go to this page" requests from the phone scrubber to the view on screen (Book owns its
 * page state; Pages and Lines scroll). One listener: the mounted view.
 */
let gotoListener: ((page: number) => void) | null = null;
export function onReaderGoto(fn: ((page: number) => void) | null) {
  gotoListener = fn;
}
export function readerGoto(page: number) {
  gotoListener?.(page);
}
