"use client";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAudio } from "@/context/AudioContext";
import { useSettings } from "@/context/SettingsContext";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FocusSlot, useFocusSlots } from "./focusSlots";
import { isControlTarget } from "./utils";
import { cn } from "@/lib/utils";
import { MushafPage, PageData, useMushafPages, type MarginFit } from "./mushaf";
import { PageMarksInline } from "./MushafMargin";
import { LegendButton, MushafLegend } from "./TajweedLegend";
import { WordPopover, type WordSelection } from "./WordPopover";

// ─── Spread View (3-pane zero-scroll Book Studio) ────────────

export function SpreadView({
  surahPages,
  showBismillah = false,
  fontSize,
  surahId,
  surahName,
  arabicName,
  verseTextMap,
  translationMap,
  pageMap,
  onProgress,
  onVisibleChange,
}: {
  onVisibleChange?: (verseKeys: string[]) => void;
  surahPages: [number, number];
  showBismillah?: boolean;
  fontSize: number;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  translationMap?: Record<string, string>;
  /** verse key → mushaf page, for deep links and following the recitation. */
  pageMap?: Record<string, number>;
  onProgress?: (surahId: number, verseNumber?: number) => void;
}) {
  const t = useTranslations("surah");
  const { activeVerseKey, isPlaying } = useAudio();
  // Focus mode on wide screens: the key and page info move to the side columns.
  const sideSlots = !!useFocusSlots().right;
  const { showTajweed, autoScroll } = useSettings();
  const [startPage, endPage] = surahPages;
  const [selected, setSelected] = useState<WordSelection | null>(null);
  const [fits, setFits] = useState<Record<string, MarginFit>>({});
  const reportFit = useCallback((side: string, next: MarginFit) => {
    setFits((all) => {
      const prev = all[side];
      return prev && prev.marks === next.marks && prev.legend === next.legend ? all : { ...all, [side]: next };
    });
  }, []);
  const onWordClick = useCallback(
    (word: WordSelection["word"], el: HTMLElement) =>
      setSelected((cur) => (cur?.word.id === word.id ? null : { word, rect: el.getBoundingClientRect() })),
    []
  );

  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Current spread: first visible page (right page in RTL)
  const [currentLeft, setCurrentLeft] = useState(startPage);
  const { getPage, loadPage: fetchPage } = useMushafPages();
  const touchStartX = useRef<number | null>(null);

  const step = isDesktop ? 2 : 1;
  const rightPageNum = currentLeft;
  const leftPageNum =
    isDesktop && currentLeft + 1 <= endPage ? currentLeft + 1 : null;

  useEffect(() => {
    fetchPage(rightPageNum);
    if (leftPageNum) fetchPage(leftPageNum);
    if (rightPageNum - 1 >= startPage) fetchPage(rightPageNum - 1);
    if ((leftPageNum || rightPageNum) + 1 <= endPage) {
      fetchPage((leftPageNum || rightPageNum) + 1);
    }
  }, [rightPageNum, leftPageNum, fetchPage, startPage, endPage]);

  const rightPage = getPage(rightPageNum);
  const leftPage = leftPageNum ? getPage(leftPageNum) : null;

  // Extract ordered unique verse keys visible on the currently open spread for the Right Translation Rail
  const visibleVerseKeys = useMemo(() => {
    const keys: string[] = [];
    const seen = new Set<string>();
    const collect = (page: PageData | null) => {
      if (!page || page.loading) return;
      for (let lineNum = 1; lineNum <= 15; lineNum++) {
        const words = page.lines.get(lineNum);
        if (!words) continue;
        for (const w of words) {
          if (w.verse_key && !seen.has(w.verse_key)) {
            seen.add(w.verse_key);
            keys.push(w.verse_key);
          }
        }
      }
    };
    collect(rightPage);
    collect(leftPage);
    return keys;
  }, [rightPage, leftPage]);

  useEffect(() => {
    onVisibleChange?.(visibleVerseKeys);
  }, [visibleVerseKeys, onVisibleChange]);

  useEffect(() => {
    if (!surahId || !onProgress || !rightPage || rightPage.loading) return;
    for (let lineNum = 1; lineNum <= 15; lineNum++) {
      const words = rightPage.lines.get(lineNum);
      if (!words) continue;
      for (const word of words) {
        const [sStr, vStr] = (word.verse_key || "").split(":");
        if (Number(sStr) === surahId && Number(vStr) > 0) {
          onProgress(surahId, Number(vStr));
          return;
        }
      }
    }
  }, [surahId, onProgress, rightPage, rightPageNum]);

  // First page of the spread that shows `page` (spreads start on the surah's first page).
  const spreadStartFor = useCallback(
    (page: number) => (isDesktop ? startPage + Math.floor((page - startPage) / 2) * 2 : page),
    [isDesktop, startPage]
  );
  const spreadShows = useCallback(
    (page: number) => page === rightPageNum || page === leftPageNum,
    [rightPageNum, leftPageNum]
  );

  // Deep link (?verse=N): open on the spread holding that verse and flash it.
  const [targetVerse, setTargetVerse] = useState<string | null>(null);
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current) return;
    const v = new URLSearchParams(window.location.search).get("verse");
    if (!v || !surahId || !pageMap) return;
    deepLinked.current = true;
    const key = `${surahId}:${v}`;
    const page = pageMap?.[key];
    if (page && page >= startPage && page <= endPage) setCurrentLeft(spreadStartFor(page));
    setTargetVerse(key);
  }, [surahId, pageMap, startPage, endPage, spreadStartFor]);
  useEffect(() => {
    if (!targetVerse) return;
    const els = document.querySelectorAll<HTMLElement>(`[data-verse-key="${targetVerse}"]`);
    if (!els.length) return;
    els.forEach((el) => el.classList.add("verse-highlight"));
    setTargetVerse(null);
    const timer = setTimeout(() => els.forEach((el) => el.classList.remove("verse-highlight")), 2000);
    return () => clearTimeout(timer);
  }, [targetVerse, rightPage, leftPage]);

  // Follow the recitation (if auto-scroll is on): turn to the spread holding the verse.
  // Only when the verse changes, so turning pages by hand during playback sticks.
  const followedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeVerseKey || !surahId) return;
    if (followedKey.current === activeVerseKey) return;
    if (Number(activeVerseKey.split(":")[0]) !== surahId) return;
    followedKey.current = activeVerseKey;
    const page = pageMap?.[activeVerseKey];
    if (!page || page < startPage || page > endPage || spreadShows(page)) return;
    setSelected(null);
    setCurrentLeft(spreadStartFor(page));
  }, [activeVerseKey, isPlaying, autoScroll, surahId, pageMap, startPage, endPage, spreadShows, spreadStartFor]);

  // Notes for pages whose margin can't hold the labels go under the spread; same for the legend.
  const marksInline = [
    ...(fits.right && fits.right.marks !== "label" ? rightPage?.marks ?? [] : []),
    ...(leftPageNum && fits.left && fits.left.marks !== "label" ? leftPage?.marks ?? [] : []),
  ];
  const spreadMarks = [...(rightPage?.marks ?? []), ...(leftPageNum ? leftPage?.marks ?? [] : [])];
  const legendHidden = !(leftPageNum ? fits.left?.legend : fits.right?.legend);

  const canGoPrev = currentLeft > startPage;
  const canGoNext = leftPageNum ? leftPageNum < endPage : rightPageNum < endPage;

  const goNext = useCallback(() => {
    setSelected(null);
    setCurrentLeft((p) => Math.min(p + step, endPage));
  }, [step, endPage]);

  const goPrev = useCallback(() => {
    setSelected(null);
    setCurrentLeft((p) => Math.max(p - step, startPage));
  }, [step, startPage]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isControlTarget(e.target)) return;
      if (e.key === "ArrowRight" && canGoPrev) goPrev();
      else if (e.key === "ArrowLeft" && canGoNext) goNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canGoPrev, canGoNext, goPrev, goNext]);

  // Touch swipe navigation (RTL book: swipe right -> next page, swipe left -> previous page)
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 50) return;
    if (dx > 0 && canGoNext) goNext();
    else if (dx < 0 && canGoPrev) goPrev();
  };

  return (
    <div className="h-full min-h-0" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {arabicName && (
        <h1 lang="ar" className="sr-only">
          {t("surahPrefix")} {arabicName}
        </h1>
      )}
      {/* ─── Book Stage ─── */}
      <div
        className="min-w-0 min-h-0 h-full flex flex-col items-center px-1 sm:px-2 py-2"
      >
        {/* Book + Side Edge Page-Flip Controls */}
        <div className="flex-1 min-h-0 w-full flex items-center gap-2.5">
          {/* Left-edge button (Next page in RTL book) */}
          <button
            onClick={goNext}
            disabled={!canGoNext}
            title={t("next")}
            aria-label={t("next")}
            className="hidden lg:flex w-9 h-16 rounded-xl items-center justify-center flex-shrink-0
              bg-surface hover:bg-surface-2 border border-line hover:border-line-strong
              text-ink-3 hover:text-ink transition-colors duration-150
              disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* The Mushaf Book Spread — grows to fill the space between the side rails */}
          <div className="h-full min-h-0 flex-1 min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${currentLeft}-${isDesktop ? "2" : "1"}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                dir="rtl"
                className="h-full grid grid-cols-1 lg:grid-cols-2 gap-0"
              >
                <MushafPage
                  pageData={rightPage}
                  position="right"
                  fontSize={fontSize}
                  showBismillah={showBismillah && currentLeft === startPage}
                  surahId={surahId}
                  surahName={surahName}
                  arabicName={arabicName}
                  verseTextMap={verseTextMap}
                  activeVerseKey={activeVerseKey}
                  selectedVerseKey={selected?.word.verse_key}
                  selectedWordId={selected?.word.id}
                  onWordClick={onWordClick}
                  // Single page (mobile): its one margin carries the legend too.
                  legend={showTajweed && !leftPageNum && !sideSlots ? <MushafLegend waqf={false} /> : undefined}
                  onMarginFit={(f) => reportFit("right", f)}
                />

                {isDesktop &&
                  (leftPageNum ? (
                    <MushafPage
                      pageData={leftPage}
                      position="left"
                      fontSize={fontSize}
                      surahId={surahId}
                      surahName={surahName}
                      arabicName={arabicName}
                      verseTextMap={verseTextMap}
                      activeVerseKey={activeVerseKey}
                      selectedVerseKey={selected?.word.verse_key}
                      selectedWordId={selected?.word.id}
                      onWordClick={onWordClick}
                      legend={showTajweed && !sideSlots ? <MushafLegend waqf={false} /> : undefined}
                      onMarginFit={(f) => reportFit("left", f)}
                    />
                  ) : (
                    <div className="h-full min-h-0 rounded-l-2xl border border-line border-dashed hidden lg:block" />
                  ))}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right-edge button (Previous page in RTL book) */}
          <button
            onClick={goPrev}
            disabled={!canGoPrev}
            title={t("previous")}
            aria-label={t("previous")}
            className="hidden lg:flex w-9 h-16 rounded-xl items-center justify-center flex-shrink-0
              bg-surface hover:bg-surface-2 border border-line hover:border-line-strong
              text-ink-3 hover:text-ink transition-colors duration-150
              disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {sideSlots && (
          <>
            <FocusSlot side="left">
              <MushafLegend />
            </FocusSlot>
            <FocusSlot side="right">
              <div className="flex flex-col items-start gap-3 font-english">
                <span className="text-[13px] text-ink-2 tabular-nums" dir="ltr">
                  {rightPageNum}
                  {leftPageNum ? ` – ${leftPageNum}` : ""}
                  <span className="text-ink-3"> / {endPage}</span>
                </span>
                {spreadMarks.length > 0 && (
                  <PageMarksInline marks={spreadMarks} className="flex-col items-start gap-2 text-[12px] text-ink-2" />
                )}
              </div>
            </FocusSlot>
          </>
        )}

        {/* Minimal Page Indicator + Focus Mode Toggle + Mobile Flip Buttons */}
        <div className={cn("flex-shrink-0 flex items-center justify-center gap-4 pt-2", sideSlots && "hidden")}>
          <button
            onClick={goNext}
            disabled={!canGoNext}
            className="lg:hidden inline-flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-english
              bg-surface border border-line text-ink-2 hover:text-ink transition-colors duration-150 disabled:opacity-30"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {t("next")}
          </button>

          {/* The spread's notes, where the page margins are too narrow for their labels. */}
          {marksInline.length > 0 && (
            <PageMarksInline marks={marksInline} className="hidden sm:inline-flex text-[11px] font-english" />
          )}

          <div className="inline-flex items-center gap-2 h-8 px-3 rounded-full bg-surface border border-line">
            <span className="text-[11px] text-ink-2 font-english tabular-nums">
              {rightPageNum}
              {leftPageNum ? ` – ${leftPageNum}` : ""}
            </span>
            <span className="text-[11px] text-ink-3 font-english tabular-nums">
              / {endPage}
            </span>
          </div>

          <button
            onClick={goPrev}
            disabled={!canGoPrev}
            className="lg:hidden inline-flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-english
              bg-surface border border-line text-ink-2 hover:text-ink transition-colors duration-150 disabled:opacity-30"
          >
            {t("previous")}
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {showTajweed && legendHidden && <LegendButton />}
        </div>
      </div>

      <WordPopover
        translationMap={translationMap}
        selection={selected}
        onClose={() => setSelected(null)}
        surahName={surahName}
        arabicName={arabicName}
        verseTextMap={verseTextMap}
      />

    </div>
  );
}
