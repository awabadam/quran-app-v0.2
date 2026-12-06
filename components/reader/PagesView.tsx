"use client";
import { memo, useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useSettings } from "@/context/SettingsContext";
import { useAudio } from "@/context/AudioContext";
import { getLocaleTranslation } from "@/lib/translations";
import { useLocale, useTranslations } from "next-intl";
import { SurahIntro, SurahFooterNav, type SurahMeta } from "@/components/SurahHeader";
import { isControlTarget } from "./utils";
import { isWordTarget, MushafLines, useMushafPages, type MarginFit } from "./mushaf";
import { PageMarksInline } from "./MushafMargin";
import { LegendButton, MushafLegend } from "./TajweedLegend";
import { useSurahStep } from "./surahStep";
import { onReaderGoto, setReaderPosition } from "./position";
import { WordPopover, type WordSelection } from "./WordPopover";

// ─── Flow View ───────────────────────────────────────────────

/** Pages either side of the visible one that render their content. */
const RENDER_WINDOW = 2;

/** Memoized: SurahView re-renders when the visible verses change; the props here are stable. */
export const FlowView = memo(function FlowView({
  surahPages,
  pageMap,
  fontSize,
  translationMap,
  verseTextMap,
  surahId,
  surahName,
  arabicName,
  meta,
  onVisibleChange,
}: {
  surahPages: [number, number];
  pageMap: { [key: string]: number };
  fontSize: number;
  translationMap: { [key: string]: string };
  verseTextMap: Record<string, string>;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  meta?: SurahMeta;
  onVisibleChange?: (verseKeys: string[]) => void;
}) {
  const { showTranslation, autoScroll, showTajweed } = useSettings();
  const { activeVerseKey, isPlaying } = useAudio();
  const t = useTranslations("surah");
  const locale = useLocale();
  const translationLang = getLocaleTranslation(locale).language;
  const { version, getPage, loadPage } = useMushafPages();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<WordSelection | null>(null);
  // What each page's margins could hold; the rest goes in its footer.
  const [fits, setFits] = useState<Record<number, MarginFit>>({});
  const reportFit = useCallback((pageNum: number, next: MarginFit) => {
    setFits((all) => {
      const prev = all[pageNum];
      return prev && prev.marks === next.marks && prev.legend === next.legend ? all : { ...all, [pageNum]: next };
    });
  }, []);
  const [visibleIndex, setVisibleIndex] = useState(0);
  const [targetVerse, setTargetVerse] = useState<string | null>(null);

  const [startPage, endPage] = surahPages;
  const pageNumbers = useMemo(
    () => Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i),
    [startPage, endPage]
  );

  // Load the visible page first (its words and font get the bandwidth), then its neighbours.
  useEffect(() => {
    let cancelled = false;
    const neighbours = () => {
      if (cancelled) return;
      for (let i = visibleIndex - 1; i <= visibleIndex + 2; i++) {
        if (i !== visibleIndex && i >= 0 && i < pageNumbers.length) loadPage(pageNumbers[i]);
      }
    };
    const current = pageNumbers[visibleIndex];
    if (current) loadPage(current).then(neighbours, neighbours);
    return () => {
      cancelled = true;
    };
  }, [visibleIndex, pageNumbers, loadPage]);

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const sections = root.querySelectorAll<HTMLElement>("[data-flow-index]");
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!hit) return;
        const idx = Number((hit.target as HTMLElement).dataset.flowIndex);
        if (!Number.isNaN(idx)) setVisibleIndex(idx);
      },
      { root, threshold: 0.6 }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [pageNumbers.length]);

  // Arrow keys page through the surah; at either end they step into the next/previous one.
  const { nextSurah, prevSurah, prefetchNext } = useSurahStep(surahId);
  // On the last page: warm the next surah (its route and the page after this one), so
  // stepping into it shows words, not a spinner.
  const onLastPage = visibleIndex === pageNumbers.length - 1;
  useEffect(() => {
    if (!onLastPage) return;
    prefetchNext();
    if (endPage < 604) loadPage(endPage + 1);
  }, [onLastPage, prefetchNext, endPage, loadPage]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isControlTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const scroller = scrollerRef.current;
      if (!scroller) return;
      const forward = e.key === "ArrowDown" || e.key === "PageDown" || e.key === "ArrowLeft";
      const back = e.key === "ArrowUp" || e.key === "PageUp" || e.key === "ArrowRight";
      if (!forward && !back) return;
      // A focused mushaf word keeps its arrows (it moves between words); Page Up/Down still scroll.
      if (e.key.startsWith("Arrow") && isWordTarget(e.target)) return;
      e.preventDefault();
      if (forward && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) nextSurah();
      else if (back && scroller.scrollTop <= 4) prevSurah();
      else scroller.scrollBy({ top: forward ? scroller.clientHeight : -scroller.clientHeight, behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nextSurah, prevSurah]);

  const pageIndexOfVerse = useCallback(
    (verseKey: string) => {
      const page = pageMap[verseKey];
      return page ? page - startPage : -1;
    },
    [pageMap, startPage]
  );

  // Bring a verse into view: jump to its page first (it may not be loaded yet),
  // then centre the verse once its words exist.
  const revealVerse = useCallback(
    (verseKey: string, highlight: boolean) => {
      const idx = pageIndexOfVerse(verseKey);
      const verseNo = verseKey.split(":")[1];
      const el = document.getElementById(`verse-${verseNo}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if (highlight) {
          el.classList.add("verse-highlight");
          setTimeout(() => el.classList.remove("verse-highlight"), 2000);
        }
        return true;
      }
      if (idx >= 0) {
        scrollerRef.current
          ?.querySelector(`[data-flow-index="${idx}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return false;
    },
    [pageIndexOfVerse]
  );

  // Deep link (?verse=N): open on that verse's page. ?page=end opens on the last page.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("page") === "end") {
      scrollerRef.current
        ?.querySelector<HTMLElement>(`[data-flow-index="${pageNumbers.length - 1}"]`)
        ?.scrollIntoView({ block: "start" });
      return;
    }
    const v = new URLSearchParams(window.location.search).get("verse");
    if (v && surahId) setTargetVerse(`${surahId}:${v}`);
  }, [surahId, pageNumbers.length]);
  useEffect(() => {
    if (!targetVerse) return;
    if (revealVerse(targetVerse, true)) setTargetVerse(null);
  }, [targetVerse, version, revealVerse]);
  // A page that was already loaded only gets its words once it enters the render
  // window, without a version change: finish the reveal then.
  useEffect(() => {
    if (!targetVerse) return;
    if (!document.getElementById(`verse-${targetVerse.split(":")[1]}`)) return;
    revealVerse(targetVerse, true);
    setTargetVerse(null);
  }, [targetVerse, visibleIndex, revealVerse]);

  // Follow the recitation (if auto-scroll is on).
  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeVerseKey || !surahId) return;
    if (Number(activeVerseKey.split(":")[0]) !== surahId) return;
    revealVerse(activeVerseKey, false);
  }, [activeVerseKey, isPlaying, surahId, autoScroll, revealVerse]);

  useEffect(() => {
    const page = getPage(pageNumbers[visibleIndex]);
    const keys: string[] = [];
    if (page && !page.loading) {
      for (const line of Array.from(page.lines.values())) {
        for (const w of line) {
          if (translationMap[w.verse_key] && !keys.includes(w.verse_key)) keys.push(w.verse_key);
        }
      }
    }
    onVisibleChange?.(keys);
  }, [visibleIndex, version, pageNumbers, getPage, translationMap, onVisibleChange]);

  const selectedKey = selected?.word.verse_key ?? null;

  // Report the page in view (the phone chips, pill and scrubber follow it).
  const visiblePageNum = pageNumbers[visibleIndex];
  const visiblePage = visiblePageNum ? getPage(visiblePageNum) : null;
  useEffect(() => {
    if (!visiblePage || visiblePage.loading || !visiblePageNum) return;
    const first = [...visiblePage.lines.values()].flat().find((w) => w.char_type_name === "word");
    setReaderPosition({
      page: visiblePageNum,
      surahId: visiblePage.surahId,
      juz: visiblePage.juz,
      hizb: visiblePage.hizb,
      rub: visiblePage.rub,
      verseKey: first?.verse_key,
    });
  }, [visiblePage, visiblePageNum]);

  // The phone scrubber jumps here.
  useEffect(() => {
    onReaderGoto((page) => {
      setSelected(null);
      document.getElementById(`flow-page-${page}`)?.scrollIntoView({ block: "start" });
    });
    return () => onReaderGoto(null);
  }, []);

  return (
    <>
      <div
        ref={scrollerRef}
        onScroll={() => selected && setSelected(null)}
        className="h-full overflow-y-auto snap-y snap-mandatory overscroll-y-contain scrollbar-hide"
      >
        {pageNumbers.map((pageNum, gi) => {
          // Only pages near the one in view carry their words (a long surah is ~50
          // pages, thousands of word spans). The rest stay as empty full-height
          // sections, so the scroll height, snapping, the visibility observer and
          // deep-link targets are unchanged.
          if (Math.abs(gi - visibleIndex) > RENDER_WINDOW) {
            return (
              <section
                key={pageNum}
                id={`flow-page-${pageNum}`}
                data-flow-index={gi}
                data-margin-bounds
                className="h-full snap-start overflow-y-auto scrollbar-hide"
              />
            );
          }
          const page = getPage(pageNum);
          const fit = fits[pageNum];
          return (
            <section
              key={pageNum}
              id={`flow-page-${pageNum}`}
              data-flow-index={gi}
              data-margin-bounds
              className="h-full snap-start overflow-y-auto scrollbar-hide"
            >
              <div className="min-h-full w-full max-w-3xl mx-auto px-2.5 sm:px-10 pt-4 sm:pt-8 pb-6 sm:pb-8 flex flex-col">
                {gi === 0 && meta && <SurahIntro meta={meta} className="mb-6 sm:mb-8" />}
                {/* Font follows the reader's size but never past what fits a full mushaf
                    line (~20em) in this column, so lines keep the printed breaks. */}
                <div className="@container flex-1 flex flex-col justify-center">
                  {page && !page.loading && page.lines.size > 0 ? (
                    <MushafLines
                      page={page}
                      variant="flow"
                      activeVerseKey={activeVerseKey}
                      selectedVerseKey={selectedKey}
                      selectedWordId={selected?.word.id}
                      surahId={surahId}
                      surahName={surahName}
                      arabicName={arabicName}
                      verseTextMap={verseTextMap}
                      onWordClick={(word, el) => {
                        const rect = el.getBoundingClientRect();
                        setSelected(selected?.word.id === word.id ? null : { word, rect, el });
                      }}
                      // Notes beside the line's start, the legend on the far side.
                      marksSide="right"
                      legend={showTajweed ? <MushafLegend /> : undefined}
                      legendSide="left"
                      onMarginFit={(f) => reportFit(pageNum, f)}
                      style={{ fontSize: `min(${fontSize}px, ${page.exactFont ? "5.6cqw" : "4.6cqw"})` }}
                    />
                  ) : (
                    <div className="flex-1 min-h-[50vh] flex items-center justify-center">
                      {page?.failed ? (
                        <button
                          onClick={() => loadPage(pageNum)}
                          className="text-[13px] text-ink-3 hover:text-ink font-english underline underline-offset-4"
                        >
                          {t("retry")}
                        </button>
                      ) : (
                        <div className="w-5 h-5 border-2 border-accent/30 border-t-accent rounded-full animate-spin motion-reduce:animate-none" />
                      )}
                    </div>
                  )}
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-english tabular-nums text-ink-3 select-none">
                  {/* Where the margin is too narrow for them, the page's notes join its number. */}
                  {fit && fit.marks !== "label" && page?.marks && <PageMarksInline marks={page.marks} />}
                  {/* Phones show the page in the reader's foot pill. */}
                  <span className="max-md:hidden">{pageNum}</span>
                  {showTajweed && fit && !fit.legend && <LegendButton className="h-7 px-2.5" />}
                </div>
                {gi === pageNumbers.length - 1 && surahId && (
                  <SurahFooterNav surahId={surahId} className="mt-8" />
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* The tapped word's meaning and sound, then its verse's actions. */}
      <WordPopover
        selection={selected}
        onClose={() => setSelected(null)}
        surahName={surahName}
        arabicName={arabicName}
        verseTextMap={verseTextMap}
        translationMap={translationMap}
        translationLang={translationLang}
        showTranslation={showTranslation}
      />
    </>
  );
});
