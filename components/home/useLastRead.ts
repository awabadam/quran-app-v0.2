"use client";
import { useMemo, useSyncExternalStore } from "react";
import { useReadingProgress } from "@/context/ReadingProgressContext";

const KEY = "readingProgress";

export interface LastRead {
  surahId: number;
  surahName: string;
  surahArabic: string;
  verseNumber: number;
  timestamp: string;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * The reader's last position. `undefined` until the client has read storage
 * (server render and hydration), `null` for a first-time reader.
 *
 * Reads localStorage directly instead of waiting for ReadingProgressProvider's
 * mount effect, so a returning reader never sees the first-time layout flash.
 */
export function useLastRead(): LastRead | null | undefined {
  const { lastRead } = useReadingProgress();
  const raw = useSyncExternalStore(subscribe, readRaw, () => undefined);

  const stored = useMemo(() => {
    if (raw === undefined) return undefined;
    if (!raw) return null;
    try {
      const p = JSON.parse(raw) as LastRead;
      return typeof p?.surahId === "number" ? p : null;
    } catch {
      return null;
    }
  }, [raw]);

  if (stored === undefined) return undefined;
  return (lastRead as LastRead | null) ?? stored;
}
