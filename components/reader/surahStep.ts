"use client";
import { useCallback } from "react";
import { useRouter } from "@/i18n/navigation";

/** sessionStorage key: the direction of a page turn that crossed into another surah. */
export const ARRIVAL_KEY = "quran-book-turn";

/**
 * Step past the ends of a surah: forward opens the next surah at its start, back opens
 * the previous one at its end (?page=end). Records the direction so the next view can
 * continue the turn instead of popping in.
 */
export function useSurahStep(surahId?: number) {
  const router = useRouter();
  const hasNext = !!surahId && surahId < 114;
  const hasPrev = !!surahId && surahId > 1;
  const nextSurah = useCallback(() => {
    if (!surahId || surahId >= 114) return;
    sessionStorage.setItem(ARRIVAL_KEY, "1");
    router.push(`/${surahId + 1}`);
  }, [surahId, router]);
  const prevSurah = useCallback(() => {
    if (!surahId || surahId <= 1) return;
    sessionStorage.setItem(ARRIVAL_KEY, "-1");
    router.push(`/${surahId - 1}?page=end`);
  }, [surahId, router]);
  const prefetchNext = useCallback(() => {
    if (surahId && surahId < 114) router.prefetch(`/${surahId + 1}`);
  }, [surahId, router]);
  const prefetchPrev = useCallback(() => {
    if (surahId && surahId > 1) router.prefetch(`/${surahId - 1}?page=end`);
  }, [surahId, router]);
  return { hasNext, hasPrev, nextSurah, prevSurah, prefetchNext, prefetchPrev };
}
