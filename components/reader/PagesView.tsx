"use client";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useSettings } from "@/context/SettingsContext";
import { useAudio } from "@/context/AudioContext";
import { getLocaleTranslation } from "@/lib/translations";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Play } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { SurahIntro, SurahFooterNav, type SurahMeta } from "@/components/SurahHeader";
import { isControlTarget } from "./utils";
import { MushafLines, useMushafPages } from "./mushaf";
import { VerseShareButtons } from "./VerseShareButtons";

// ─── Flow View ───────────────────────────────────────────────

export function FlowView({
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
  const { showTranslation, autoScroll } = useSettings();
  const { activeVerseKey, isPlaying, playSurah } = useAudio();
  const t = useTranslations("surah");
  const tAudio = useTranslations("audio");
  const locale = useLocale();
  const translationLang = getLocaleTranslation(locale).language;
  const { version, getPage, loadPage } = useMushafPages();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<{ verseKey: string; rect: DOMRect } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [visibleIndex, setVisibleIndex] = useState(0);
  const [targetVerse, setTargetVerse] = useState<string | null>(null);

  const [startPage, endPage] = surahPages;
  const pageNumbers = useMemo(
    () => Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i),
    [startPage, endPage]
  );

  // Load the visible page and its neighbours.
  useEffect(() => {
    for (let i = visibleIndex - 1; i <= visibleIndex + 2; i++) {
      if (i >= 0 && i < pageNumbers.length) loadPage(pageNumbers[i]);
    }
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isControlTarget(e.target)) return;
      const scroller = scrollerRef.current;
      if (!scroller) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "ArrowLeft") {
        e.preventDefault();
        scroller.scrollBy({ top: scroller.clientHeight, behavior: "smooth" });
      } else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "ArrowRight") {
        e.preventDefault();
        scroller.scrollBy({ top: -scroller.clientHeight, behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  // Deep link (?verse=N): open on that verse's page.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("verse");
    if (v && surahId) setTargetVerse(`${surahId}:${v}`);
  }, [surahId]);
  useEffect(() => {
    if (!targetVerse) return;
    if (revealVerse(targetVerse, true)) setTargetVerse(null);
  }, [targetVerse, version, revealVerse]);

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

  const handleCopy = async (verseKey: string) => {
    const translation = translationMap[verseKey] || "";
    const text = `${verseTextMap[verseKey] || ""}${translation ? `\n\n${translation}` : ""}\n\n— ${surahName} ${verseKey}`;
    await navigator.clipboard.writeText(text);
    setCopiedKey(verseKey);
    toast.success(t("copied"));
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const selectedKey = selected?.verseKey ?? null;
  const selectedSurahId = selectedKey ? Number(selectedKey.split(":")[0]) : undefined;
  const selectedTranslation = selectedKey ? translationMap[selectedKey] || "" : "";

  return (
    <>
      <div
        ref={scrollerRef}
        onScroll={() => selected && setSelected(null)}
        className="h-full overflow-y-auto snap-y snap-mandatory overscroll-y-contain scrollbar-hide"
      >
        {pageNumbers.map((pageNum, gi) => {
          const page = getPage(pageNum);
          return (
            <section
              key={pageNum}
              id={`flow-page-${pageNum}`}
              data-flow-index={gi}
              className="h-full snap-start overflow-y-auto scrollbar-hide"
            >
              <div className="min-h-full w-full max-w-3xl mx-auto px-4 sm:px-10 pt-6 sm:pt-8 pb-8 flex flex-col">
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
                      surahId={surahId}
                      surahName={surahName}
                      arabicName={arabicName}
                      verseTextMap={verseTextMap}
                      onWordClick={(verseKey, el) => {
                        const r = el.getBoundingClientRect();
                        setSelected(selectedKey === verseKey ? null : { verseKey, rect: r });
                      }}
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
                <div className="mt-6 text-center text-[11px] font-english tabular-nums text-ink-3 select-none">
                  {pageNum}
                </div>
                {gi === pageNumbers.length - 1 && surahId && (
                  <SurahFooterNav surahId={surahId} className="mt-8" />
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Verse actions for the tapped verse, anchored to the tapped word. */}
      <Popover open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <PopoverAnchor asChild>
          <span
            aria-hidden="true"
            className="fixed pointer-events-none"
            style={
              selected
                ? {
                    left: selected.rect.left,
                    top: selected.rect.top,
                    width: selected.rect.width,
                    height: selected.rect.height,
                  }
                : { left: 0, top: 0 }
            }
          />
        </PopoverAnchor>
        <PopoverContent
          align="center"
          sideOffset={8}
          collisionPadding={12}
          className="w-auto max-w-sm p-0 bg-transparent border-0 shadow-none"
        >
          {selectedKey && (
            <div dir="ltr" className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface border border-line shadow-pop w-fit">
                <span className="px-2 text-[11px] text-ink-3 font-english tabular-nums">{selectedKey}</span>
                <span className="w-px h-4 bg-line" />
                {selectedSurahId && (
                  <>
                    <button
                      onClick={() => {
                        playSurah(selectedSurahId, selectedKey);
                        setSelected(null);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-english text-accent hover:bg-ink/5 transition-colors duration-150"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {tAudio("playFromHere")}
                    </button>
                    <span className="w-px h-4 bg-line" />
                  </>
                )}
                {verseTextMap[selectedKey] && (
                  <>
                    <VerseShareButtons
                      verseKey={selectedKey}
                      verseText={verseTextMap[selectedKey]}
                      translation={selectedTranslation}
                      surahName={surahName || ""}
                      arabicName={arabicName || ""}
                    />
                    <span className="w-px h-4 bg-line" />
                    <button
                      onClick={() => handleCopy(selectedKey)}
                      className="px-3 py-1.5 rounded-lg text-xs font-english text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors duration-150"
                    >
                      {copiedKey === selectedKey ? t("copied") : t("copy")}
                    </button>
                  </>
                )}
              </div>
              {showTranslation && selectedTranslation && (
                <p
                  lang={translationLang}
                  className="text-sm text-ink-2 font-english leading-relaxed text-pretty text-start py-3 px-4 rounded-xl bg-surface border border-line shadow-pop max-w-sm"
                >
                  {selectedTranslation}
                </p>
              )}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </>
  );
}
