"use client";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSettings, type ReadingMode } from "@/context/SettingsContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { useAudio } from "@/context/AudioContext";
import { surahs, JUZ_START } from "@/lib/surahs";
import { generateVerseShareImage } from "@/lib/shareImage";
import { useShareActions } from "./ShareMenu";
import { getLocaleTafsir, getLocaleTranslation } from "@/lib/translations";
import { fetchChapterTafsir } from "@/lib/quranText";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  List,
  Play,
  Rows3,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import VerseCount from "./VerseCount";
import AudioPlayer from "./AudioPlayer";
import { useReadingNav } from "./Navbar";
import { ReaderSettingsPanel, ToggleRow } from "./settings/SettingsControls";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { BismillahMark } from "./Bismillah";
import { SurahIntro, SurahFooterNav, type SurahMeta } from "./SurahHeader";
import { cn } from "@/lib/utils";

interface SurahViewProps {
  verses: any[];
  surahId?: string;
  /** Surah facts for the intro drawn at the top of full-screen modes. */
  meta?: SurahMeta;
  pageMap?: { [key: string]: number };
  translationMap?: { [key: string]: string };
  showBismillah?: boolean;
  surahPages?: [number, number];
}

// ─── Flow View ───────────────────────────────────────────────

/** Arrow keys belong to focused controls (sliders, the colour wheel, tabs, inputs), not page turning. */
function isControlTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return !!target.closest(
    'input, textarea, select, [contenteditable="true"], [role="slider"], [role="radio"], [role="tab"], [role="listbox"], [role="menu"], [role="dialog"]'
  );
}

function FlowView({
  verses,
  pageMap,
  fontSize,
  translationMap,
  surahId,
  surahName,
  arabicName,
  showBismillah = false,
  meta,
  onVisibleChange,
}: {
  onVisibleChange?: (verseKeys: string[]) => void;
  verses: any[];
  pageMap: { [key: string]: number };
  fontSize: number;
  translationMap: { [key: string]: string };
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  showBismillah?: boolean;
  meta?: SurahMeta;
}) {
  const { showTranslation, autoScroll } = useSettings();
  const { activeVerseKey, isPlaying, playSurah } = useAudio();
  const t = useTranslations("surah");
  const tAudio = useTranslations("audio");
  const locale = useLocale();
  const translationLang = getLocaleTranslation(locale).language;
  const [activeVerse, setActiveVerse] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const pages = useMemo(() => {
    const groups: { page: number; items: { verse: any; index: number }[] }[] = [];
    verses.forEach((verse: any, index: number) => {
      const page = pageMap[verse.verse_key] || 0;
      const last = groups[groups.length - 1];
      if (!last || last.page !== page) groups.push({ page, items: [{ verse, index }] });
      else last.items.push({ verse, index });
    });
    return groups;
  }, [verses, pageMap]);

  const [visibleIndex, setVisibleIndex] = useState(0);

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const sections = root.querySelectorAll<HTMLElement>("[data-flow-index]");
    if (!sections.length) return;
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
  }, [pages.length]);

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

  // Smoothly scroll to the currently recited verse as audio advances (if autoScroll is enabled)
  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeVerseKey || !surahId) return;
    const [playingSurah, playingVerse] = activeVerseKey.split(":");
    if (Number(playingSurah) !== surahId) return;
    const el = document.getElementById(`verse-${playingVerse}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeVerseKey, isPlaying, surahId, autoScroll]);

  const handleCopy = async (
    e: React.MouseEvent,
    verseKey: string,
    verseTextUthmani: string
  ) => {
    e.stopPropagation();
    const translation = translationMap[verseKey] || "";
    const text = `${verseTextUthmani}${translation ? `\n\n${translation}` : ""}\n\n— ${surahName} ${verseKey}`;
    await navigator.clipboard.writeText(text);
    setCopiedKey(verseKey);
    toast.success(t("copied"));
    setTimeout(() => setCopiedKey(null), 1500);
  };

  useEffect(() => {
    onVisibleChange?.(pages[visibleIndex]?.items.map(({ verse }) => verse.verse_key) ?? []);
  }, [pages, visibleIndex, onVisibleChange]);

  return (
    <>
    <div
      ref={scrollerRef}
      className="h-full overflow-y-auto snap-y snap-mandatory overscroll-y-contain scrollbar-hide"
    >
      {pages.map((group, gi) => (
        <section
          key={`${group.page}-${gi}`}
          id={`flow-page-${group.page || gi}`}
          data-flow-index={gi}
          className="h-full snap-start overflow-y-auto scrollbar-hide"
        >
          <div className="min-h-full w-full max-w-3xl mx-auto px-5 sm:px-10 pt-6 sm:pt-8 pb-10 flex flex-col">
            {gi === 0 && meta && <SurahIntro meta={meta} className="mb-8 sm:mb-10" />}
            {gi === 0 && showBismillah && (
              <BismillahMark className="mx-auto mb-6 h-7 sm:h-8 w-auto text-ink-2" />
            )}
            <div
              lang="ar"
              dir="rtl"
              // Justified so both edges line up; the last line stays at the start edge.
              className="font-Scheherazade_New text-ink text-justify [text-align-last:start] leading-[2.1] md:leading-[2.25]"
              style={{ fontSize: `${fontSize}px` }}
            >
              {group.items.map(({ verse, index }) => {
                const verseKey = verse.verse_key;
                const translation = translationMap[verseKey] || "";
                const isActive = activeVerse === verseKey;
                const isReciting = activeVerseKey === verseKey;
                const isCopied = copiedKey === verseKey;

                return (
                  <span key={verseKey} id={`verse-${index + 1}`}>
                    <Popover
                      open={isActive}
                      onOpenChange={(open) => setActiveVerse(open ? verseKey : null)}
                    >
                      <PopoverTrigger asChild>
                        <span
                          className={cn(
                            "relative inline cursor-pointer rounded-md px-0.5 box-decoration-clone transition-colors duration-200",
                            isReciting ? "bg-accent-soft" : isActive ? "bg-ink/5" : ""
                          )}
                        >
                          <span>{verse.text_uthmani}</span>{" "}
                          <VerseCount
                            count={index + 1}
                            surahId={surahId}
                            surahName={surahName}
                            arabicName={arabicName}
                            verseText={verse.text_uthmani}
                          />{" "}
                        </span>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        sideOffset={8}
                        className="w-auto max-w-sm p-0 bg-transparent border-0 shadow-none"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div dir="ltr" className="flex flex-col gap-2">
                          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface border border-line shadow-pop w-fit">
                            {surahId && (
                              <>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playSurah(surahId, verseKey);
                                    setActiveVerse(null);
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-english text-accent hover:bg-ink/5 transition-colors duration-150"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                  {tAudio("playFromHere")}
                                </button>
                                <span className="w-px h-4 bg-line" />
                              </>
                            )}
                            <VerseShareButtons
                              verseKey={verseKey}
                              verseText={verse.text_uthmani}
                              translation={translation}
                              surahName={surahName || ""}
                              arabicName={arabicName || ""}
                            />
                            <span className="w-px h-4 bg-line" />
                            <button
                              onClick={(e) => handleCopy(e, verseKey, verse.text_uthmani)}
                              className="px-3 py-1.5 rounded-lg text-xs font-english text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors duration-150"
                            >
                              {isCopied ? t("copied") : t("copy")}
                            </button>
                          </div>
                          {showTranslation && translation && (
                            <p
                              lang={translationLang}
                              className="text-sm text-ink-2 font-english leading-relaxed text-pretty text-start py-3 px-4 rounded-xl bg-surface border border-line shadow-pop max-w-sm"
                            >
                              {translation}
                            </p>
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </span>
                );
              })}
            </div>
            {group.page > 0 && (
              <div className="mt-8 text-center text-[11px] font-english tabular-nums text-ink-3 select-none">
                {group.page}
              </div>
            )}
            {gi === pages.length - 1 && surahId && (
              <SurahFooterNav surahId={surahId} className="mt-10" />
            )}
          </div>
        </section>
      ))}
    </div>
    </>
  );
}

/** Translation of the verses currently in view; fills the reader panel. */
function TranslationList({
  verseKeys,
  translationMap,
  activeVerseKey,
  onPlay,
  emptyLabel,
}: {
  verseKeys: string[];
  translationMap: Record<string, string>;
  activeVerseKey?: string | null;
  onPlay?: (verseKey: string) => void;
  emptyLabel?: string;
}) {
  const t = useTranslations("surah");
  const tAudio = useTranslations("audio");
  const tSettings = useTranslations("settings");
  const locale = useLocale();
  const translationLang = getLocaleTranslation(locale).language;

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto px-2 py-1 scrollbar-thin divide-y divide-line">
        {verseKeys.length === 0 && emptyLabel ? (
          <p className="text-xs text-ink-3 font-english text-center py-8">{emptyLabel}</p>
        ) : (
          verseKeys.map((verseKey) => {
            const text = translationMap[verseKey];
            if (!text) return null;
            const isReciting = activeVerseKey === verseKey;
            return (
              <div
                key={verseKey}
                className={cn(
                  "px-2 py-3 transition-colors duration-200",
                  isReciting && "bg-accent-soft rounded-lg border-transparent"
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span dir="ltr" className="text-[11px] text-ink-3 font-english tabular-nums">
                    {verseKey}
                  </span>
                  {onPlay && (
                    <button
                      type="button"
                      onClick={() => onPlay(verseKey)}
                      className="w-6 h-6 -me-1 rounded-md flex items-center justify-center text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
                      title={`${tAudio("playFromHere")} ${verseKey}`}
                      aria-label={`${tAudio("playFromHere")} ${verseKey}`}
                    >
                      <Play className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p
                  lang={translationLang}
                  dir="ltr"
                  className="text-[13px] text-ink-2 font-english leading-relaxed text-pretty text-start"
                >
                  {text}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}


function LineView({
  verses,
  fontSize,
  translationMap,
  surahId,
  surahName,
  arabicName,
  meta,
  showBismillah = false,
  onVisibleChange,
  onProgress,
}: {
  verses: any[];
  fontSize: number;
  translationMap: { [key: string]: string };
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  meta?: SurahMeta;
  showBismillah?: boolean;
  onVisibleChange?: (verseKeys: string[]) => void;
  onProgress?: (surahId: number, verseNumber?: number) => void;
}) {
  const { showTranslation, autoScroll } = useSettings();
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Report verses in view (for the translation panel) and save progress, from this
  // container's own scroll — the reader shell never scrolls the window.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    let timeout: ReturnType<typeof setTimeout>;
    const update = () => {
      const top = root.getBoundingClientRect().top;
      const bottom = top + root.clientHeight;
      const keys: string[] = [];
      let first = 0;
      root.querySelectorAll<HTMLElement>("article[data-verse-key]").forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (r.bottom > top && r.top < bottom) {
          keys.push(el.dataset.verseKey!);
          if (!first) first = i + 1;
        }
      });
      onVisibleChange?.(keys);
      clearTimeout(timeout);
      if (surahId && onProgress && first) timeout = setTimeout(() => onProgress(surahId, first), 1000);
    };
    update();
    root.addEventListener("scroll", update, { passive: true });
    return () => {
      clearTimeout(timeout);
      root.removeEventListener("scroll", update);
    };
  }, [verses.length, surahId, onVisibleChange, onProgress, showTranslation]);
  const { activeVerseKey, isPlaying, playSurah } = useAudio();
  const tAudio = useTranslations("audio");
  const tSettings = useTranslations("settings");
  const locale = useLocale();
  const tafsir = getLocaleTafsir(locale);
  const translationLang = getLocaleTranslation(locale).language;
  const [tafsirMap, setTafsirMap] = useState<Record<string, string>>({});
  const [tafsirReady, setTafsirReady] = useState(false);

  useEffect(() => {
    if (!surahId) return;
    let cancel = false;
    setTafsirReady(false);
    fetchChapterTafsir(surahId, tafsir.id)
      .then((map) => {
        if (!cancel) setTafsirMap(map);
      })
      .finally(() => {
        if (!cancel) setTafsirReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [surahId, tafsir.id]);

  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeVerseKey || !surahId) return;
    const verseNo = activeVerseKey.split(":")[1];
    document.getElementById(`line-${verseNo}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeVerseKey, isPlaying, surahId, autoScroll]);

  return (
    <div ref={scrollerRef} className="h-full overflow-y-auto scrollbar-thin">
    <div className="max-w-3xl mx-auto px-5 sm:px-10 pt-6 sm:pt-8 pb-10">
      {meta && <SurahIntro meta={meta} className="mb-6 sm:mb-8" />}
      {showBismillah && <BismillahMark className="mx-auto mb-4 h-7 sm:h-8 w-auto text-ink-2" />}
      {verses.map((verse: any, index: number) => {
        const verseKey = verse.verse_key;
        const translation = translationMap[verseKey] || "";
        const interpretation = tafsirMap[verseKey] || "";
        const isReciting = activeVerseKey === verseKey;

        return (
          <article
            key={verseKey}
            id={`line-${index + 1}`}
            data-verse-key={verseKey}
            className={cn(
              showTranslation ? "py-6" : "py-2.5",
              "border-b border-line transition-colors duration-200",
              isReciting && "bg-accent-soft -mx-3 px-3 rounded-xl border-transparent"
            )}
          >
            <p
              lang="ar"
              dir="rtl"
              className={cn("font-Scheherazade_New text-start text-ink", showTranslation ? "leading-[2.1] sm:leading-[2.2]" : "leading-[1.9]")}
              style={{ fontSize: `${fontSize}px` }}
            >
              {verse.text_uthmani}{" "}
              <VerseCount
                count={index + 1}
                surahId={surahId}
                surahName={surahName}
                arabicName={arabicName}
                verseText={verse.text_uthmani}
              />
            </p>
            {showTranslation && translation && (
              <p
                lang={translationLang}
                dir="ltr"
                className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-ink-2 font-english text-pretty text-start"
              >
                {translation}
              </p>
            )}
            {interpretation && (
              <details className="mt-3 max-w-[68ch]">
                <summary className="cursor-pointer text-[12px] text-ink-3 hover:text-ink-2 font-english transition-colors duration-150">
                  {tSettings("interpretation")} · {tafsir.name}
                </summary>
                <p
                  dir="auto"
                  className="mt-2 text-[13px] leading-relaxed text-ink-3 font-english text-pretty text-start whitespace-pre-line"
                >
                  {interpretation}
                </p>
              </details>
            )}
            {surahId && (
              <button
                type="button"
                onClick={() => playSurah(surahId, verseKey)}
                className="mt-2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
                aria-label={`${tAudio("playFromHere")} ${verseKey}`}
                title={tAudio("playFromHere")}
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            )}
          </article>
        );
      })}
      {surahId && <SurahFooterNav surahId={surahId} className="mt-10" />}
    </div>
    </div>
  );
}

// ─── Mushaf Page (15-line faithful layout) ────────────────────

interface WordData {
  id: number;
  position: number;
  line_number: number;
  page_number: number;
  char_type_name: "word" | "end";
  text: string;
  verse_key: string;
  verse_number?: number;
  translation?: { text: string };
}

interface PageData {
  pageNumber: number;
  lines: Map<number, WordData[]>;
  loading: boolean;
}

function MushafPage({
  pageData,
  position,
  fontSize,
  showBismillah = false,
  surahId,
  surahName,
  arabicName,
  verseTextMap,
  activeVerseKey,
}: {
  pageData: PageData | null;
  position: "right" | "left";
  fontSize: number;
  showBismillah?: boolean;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  activeVerseKey?: string | null;
}) {
  const t = useTranslations("surah");
  const roundedClass =
    position === "right"
      ? "rounded-2xl lg:rounded-l-none lg:rounded-r-2xl"
      : "rounded-l-2xl rounded-r-none";
  // The spread is always laid out right-to-left, so the spine stays physical.
  const spineClass = position === "right" ? "lg:border-l-line-strong" : "border-r-line-strong";

  if (!pageData || pageData.loading) {
    return (
      <div
        className={`h-full min-h-0 bg-surface border border-line flex items-center justify-center ${roundedClass}`}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-5 h-5 border-2 border-accent/30 border-t-accent rounded-full animate-spin motion-reduce:animate-none" />
          <span className="text-[11px] text-ink-3 font-english">
            {t("loadingPage")}
          </span>
        </div>
      </div>
    );
  }

  const { pageNumber, lines } = pageData;
  const populatedLines = Array.from({ length: 15 }, (_, i) => i + 1)
    .map((lineNum) => ({ lineNum, words: lines.get(lineNum) || [] }))
    .filter((l) => l.words.length > 0);

  const isSparsePage = populatedLines.length <= 8;
  const maxWordsPerLine = Math.max(1, ...populatedLines.map((l) => l.words.length));
  // Scale font size conservatively so 15 lines with full Uthmani diacritics fit without clipping or scrolling
  const cappedMax = Math.min(fontSize, isSparsePage ? 30 : 23);

  return (
    <div
      className={`@container h-full min-h-0 bg-surface border border-line ${spineClass} flex flex-col py-3.5 px-5 sm:py-4 sm:px-7 lg:py-5 lg:px-8 ${roundedClass}`}
    >
      {/* Page number header */}
      <div className="flex items-center justify-center mb-1.5 flex-shrink-0">
        <span className="text-[11px] font-english text-ink-3 tabular-nums select-none">
          {pageNumber}
        </span>
      </div>

      {/* Bismillah ornament when starting a surah */}
      {showBismillah && (
        <div className="flex justify-center py-1 mb-0.5 flex-shrink-0">
          <BismillahMark className="h-6 sm:h-7 w-auto text-ink-2" />
        </div>
      )}

      {/* 15-line faithful Mushaf page — overflow-visible preserves Arabic diacritics (tashkeel) */}
      <div
        lang="ar"
        dir="rtl"
        className={`flex-1 min-h-0 flex flex-col font-Scheherazade_New text-ink overflow-visible py-1 ${
          isSparsePage
            ? "justify-center gap-3 sm:gap-4"
            : // Block is as wide as its longest line; every line justifies to that width,
              // so both edges align without stretching words across the whole page.
              "justify-center gap-[0.35em] w-fit max-w-full self-center"
        }`}
        style={{
          // A full mushaf line measures ~20em, so 4.6cqw of the page keeps every line inside it.
          fontSize: `clamp(11px, min(2.05vh, 4.6cqw), ${cappedMax}px)`,
        }}
      >
        {populatedLines.map(({ lineNum, words }, li) => (
          <div
            key={lineNum}
            className={`w-full flex items-center gap-x-[0.28em] leading-[1.65] whitespace-nowrap overflow-visible ${
              isSparsePage
                ? "justify-center flex-wrap"
                : // Like a printed mushaf: every line spans the full width, except a
                  // short closing line (e.g. where a surah ends), which is centred.
                  li === populatedLines.length - 1 && words.length < maxWordsPerLine * 0.5
                  ? "justify-center"
                  : "justify-between"
            }`}
          >
            {words.map((word, wi) => {
              const isReciting = activeVerseKey === word.verse_key;
              if (word.char_type_name === "end") {
                const [wordSurahStr, wordVerseStr] = (word.verse_key || "").split(":");
                const verseNum = parseInt(wordVerseStr || "0", 10);
                const wordSurahId = parseInt(wordSurahStr || "0", 10) || surahId;
                const matchedSurah =
                  wordSurahId === surahId
                    ? { name: surahName, arabic: arabicName }
                    : surahs.find((s) => s.id === wordSurahId);
                return (
                  <span key={`${word.id}-${wi}`} className="inline-flex items-center leading-none">
                    <VerseCount
                      mark="page"
                      count={verseNum}
                      surahId={wordSurahId}
                      surahName={matchedSurah?.name}
                      arabicName={matchedSurah?.arabic}
                      verseText={verseTextMap?.[word.verse_key]}
                    />
                  </span>
                );
              }
              return (
                <span
                  key={`${word.id}-${wi}`}
                  className={`inline-block overflow-visible rounded-sm transition-colors duration-200 ${isReciting ? "bg-accent-soft" : ""}`}
                >
                  {word.text}
                </span>
              );
            })}
          </div>
        ))}
      </div>

    </div>
  );
}

// ─── Spread View (3-pane zero-scroll Book Studio) ────────────

function SpreadView({
  surahPages,
  showBismillah = false,
  fontSize,
  surahId,
  surahName,
  arabicName,
  verseTextMap,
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
  onProgress?: (surahId: number, verseNumber?: number) => void;
}) {
  const t = useTranslations("surah");
  const { activeVerseKey } = useAudio();
  const [startPage, endPage] = surahPages;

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
  const pageCache = useRef<Map<number, PageData>>(new Map());
  const touchStartX = useRef<number | null>(null);
  const [, forceUpdate] = useState(0);

  const fetchPage = useCallback(async (pageNum: number) => {
    if (pageCache.current.has(pageNum)) return;

    pageCache.current.set(pageNum, {
      pageNumber: pageNum,
      lines: new Map(),
      loading: true,
    });
    forceUpdate((n) => n + 1);

    try {
      const res = await fetch(
        `https://api.quran.com/api/v4/verses/by_page/${pageNum}?words=true&per_page=50&word_fields=text_uthmani`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const lines = new Map<number, WordData[]>();
      for (const verse of data.verses || []) {
        for (const word of verse.words || []) {
          if (word.page_number !== pageNum) continue;
          const lineNum = word.line_number;
          if (!lines.has(lineNum)) lines.set(lineNum, []);
          lines.get(lineNum)!.push({
            id: word.id,
            position: word.position,
            line_number: word.line_number,
            page_number: word.page_number,
            char_type_name: word.char_type_name,
            text: word.text,
            verse_key: verse.verse_key,
            translation: word.translation,
          });
        }
      }

      pageCache.current.set(pageNum, { pageNumber: pageNum, lines, loading: false });
      forceUpdate((n) => n + 1);
    } catch (err) {
      console.error(`Failed to fetch page ${pageNum}:`, err);
      pageCache.current.set(pageNum, {
        pageNumber: pageNum,
        lines: new Map(),
        loading: false,
      });
      forceUpdate((n) => n + 1);
    }
  }, []);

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

  const rightPage = pageCache.current.get(rightPageNum) || null;
  const leftPage = leftPageNum ? pageCache.current.get(leftPageNum) || null : null;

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

  const canGoPrev = currentLeft > startPage;
  const canGoNext = leftPageNum ? leftPageNum < endPage : rightPageNum < endPage;

  const goNext = useCallback(() => {
    setCurrentLeft((p) => Math.min(p + step, endPage));
  }, [step, endPage]);

  const goPrev = useCallback(() => {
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

        {/* Minimal Page Indicator + Focus Mode Toggle + Mobile Flip Buttons */}
        <div className="flex-shrink-0 flex items-center justify-center gap-4 pt-2">
          <button
            onClick={goNext}
            disabled={!canGoNext}
            className="lg:hidden inline-flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-english
              bg-surface border border-line text-ink-2 hover:text-ink transition-colors duration-150 disabled:opacity-30"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {t("next")}
          </button>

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
        </div>
      </div>

    </div>
  );
}

// ─── Reader Shell ─────────────────────────────────────────────
// One layout for every mode. Pages / Lines / Book only swap the reading area;
// the index, toolbar, docked player and Translation/Settings panel never move.
//   desktop (xl): [index | toolbar · reading area · player | panel]
//   lg:           [index | toolbar · reading area · player]  panel → sheet
//   mobile:       [toolbar · reading area · player]  index + panel → sheets (tab bar)

const MODE_OPTIONS: { mode: ReadingMode; Icon: typeof FileText }[] = [
  { mode: "flow", Icon: FileText },
  { mode: "line", Icon: Rows3 },
  { mode: "spread", Icon: BookOpen },
];

function ReaderToolbar({ onOpenPanel }: { onOpenPanel: () => void }) {
  const { readingMode, setReadingMode } = useSettings();
  const readingNav = useReadingNav();
  const tSettings = useTranslations("settings");
  const tNav = useTranslations("nav");

  return (
    <div className="flex-shrink-0 flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={() => readingNav?.setSideMenuOpen(true)}
        className="hidden md:inline-flex lg:hidden h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-english text-ink-2 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
      >
        <List className="w-3.5 h-3.5" aria-hidden="true" />
        {tNav("index")}
      </button>
      <span className="hidden lg:block" />

      <div
        role="radiogroup"
        aria-label={tSettings("layout")}
        className="mx-auto md:mx-0 inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-surface border border-line"
      >
        {MODE_OPTIONS.map(({ mode, Icon }) => {
          const active = readingMode === mode;
          return (
            <button
              key={mode}
              role="radio"
              aria-checked={active}
              onClick={() => setReadingMode(mode)}
              className={cn(
                "h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-english transition-colors duration-150",
                active ? "bg-ink/10 text-ink font-medium" : "text-ink-3 hover:text-ink"
              )}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tSettings(mode)}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onOpenPanel}
        className="hidden md:inline-flex xl:hidden h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-english text-ink-2 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        {tSettings("title")}
      </button>
      <span className="hidden xl:block" />
    </div>
  );
}

function ReaderPanel({
  visibleKeys,
  translationMap,
  surahId,
  inSheet = false,
}: {
  visibleKeys: string[];
  translationMap: Record<string, string>;
  surahId?: number;
  inSheet?: boolean;
}) {
  const { showTranslation, setShowTranslation } = useSettings();
  const { activeVerseKey, playSurah } = useAudio();
  const t = useTranslations("surah");
  const tSettings = useTranslations("settings");
  const [tab, setTab] = useState<"translation" | "settings">(inSheet ? "settings" : "translation");

  useEffect(() => {
    if (inSheet) return; // opened from a "Settings" button: start on Settings
    try {
      const saved = localStorage.getItem("quran-reader-panel-tab");
      if (saved === "translation" || saved === "settings") setTab(saved);
    } catch {}
  }, [inSheet]);
  const choose = (v: string) => {
    const next = v === "settings" ? "settings" : "translation";
    setTab(next);
    if (inSheet) return;
    try {
      localStorage.setItem("quran-reader-panel-tab", next);
    } catch {}
  };

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className={cn("p-2 border-b border-line flex-shrink-0", inSheet && "pe-12")}>
        <Tabs value={tab} onValueChange={choose}>
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="translation" className="py-1">
              {tSettings("translation")}
            </TabsTrigger>
            <TabsTrigger value="settings" className="py-1">
              {tSettings("title")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex-1 min-h-0">
        {tab === "translation" ? (
          showTranslation ? (
            <TranslationList
              verseKeys={visibleKeys}
              translationMap={translationMap}
              activeVerseKey={activeVerseKey}
              emptyLabel={t("loadingPage")}
              onPlay={(verseKey) => {
                const vSurahId = Number(verseKey.split(":")[0]) || surahId;
                if (vSurahId) playSurah(vSurahId, verseKey);
              }}
            />
          ) : (
            <div className="p-4 space-y-3">
              <p className="text-[13px] text-ink-3 font-english text-pretty">{tSettings("translationOff")}</p>
              <ToggleRow
                title={tSettings("englishTranslation")}
                hint={tSettings("saheehInternational")}
                checked={showTranslation}
                onChange={setShowTranslation}
              />
            </div>
          )
        ) : (
          <div className="h-full overflow-y-auto scrollbar-thin p-4 space-y-6">
            <ReaderSettingsPanel />
            <Link
              href="/settings"
              className="inline-flex text-[13px] text-ink-3 hover:text-ink font-english underline underline-offset-4 decoration-line-strong"
            >
              {tSettings("allSettings")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SurahView({
  verses,
  surahId,
  meta,
  pageMap = {},
  translationMap = {},
  showBismillah = false,
  surahPages,
}: SurahViewProps) {
  const { fontSize, readingMode } = useSettings();
  const { saveProgress } = useReadingProgress();
  const readingNav = useReadingNav();
  const [visibleKeys, setVisibleKeysRaw] = useState<string[]>([]);
  const setVisibleKeys = useCallback((keys: string[]) => {
    setVisibleKeysRaw((prev) =>
      prev.length === keys.length && prev.every((k, i) => k === keys[i]) ? prev : keys
    );
  }, []);

  const surahIdNum = surahId ? parseInt(surahId) : undefined;
  const surah = surahIdNum ? surahs.find((s) => s.id === surahIdNum) : undefined;

  const verseTextMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const v of verses || []) {
      if (v.verse_key && v.text_uthmani) {
        map[v.verse_key] = v.text_uthmani;
      }
    }
    return map;
  }, [verses]);

  // The shell is the viewport: the page itself never scrolls behind it.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (surahIdNum) saveProgress(surahIdNum);
  }, [surahIdNum, saveProgress]);

  const panelOpen = readingNav?.readerPanelOpen ?? false;
  const setPanelOpen = readingNav?.setReaderPanelOpen ?? (() => {});
  const tSettings = useTranslations("settings");

  const shared = { surahId: surahIdNum, surahName: surah?.name, arabicName: surah?.arabic };

  const readingArea =
    readingMode === "spread" && surahPages ? (
      <SpreadView
        key="spread"
        surahPages={surahPages}
        showBismillah={showBismillah}
        fontSize={fontSize}
        verseTextMap={verseTextMap}
        onProgress={saveProgress}
        onVisibleChange={setVisibleKeys}
        {...shared}
      />
    ) : readingMode === "line" ? (
      <LineView
        key="line"
        verses={verses}
        fontSize={fontSize}
        translationMap={translationMap}
        meta={meta}
        showBismillah={showBismillah}
        onVisibleChange={setVisibleKeys}
        onProgress={saveProgress}
        {...shared}
      />
    ) : (
      <FlowView
        key="flow"
        verses={verses}
        pageMap={pageMap}
        fontSize={fontSize}
        translationMap={translationMap}
        showBismillah={showBismillah}
        meta={meta}
        onVisibleChange={setVisibleKeys}
        {...shared}
      />
    );

  const panel = <ReaderPanel visibleKeys={visibleKeys} translationMap={translationMap} surahId={surahIdNum} />;

  return (
    <div className="fixed inset-x-0 top-14 bottom-16 md:bottom-0 z-20 bg-bg grid grid-cols-1 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_19rem] gap-2 lg:gap-3 p-2 lg:p-3">
      <div className="hidden lg:block min-h-0">
        <FlowIndexRail activeSurahId={surahIdNum} />
      </div>

      <section className="min-h-0 min-w-0 flex flex-col gap-2">
        <ReaderToolbar onOpenPanel={() => setPanelOpen(true)} />
        <div className="flex-1 min-h-0 relative overflow-hidden">{readingArea}</div>
        <AudioPlayer docked />
      </section>

      <aside className="hidden xl:flex min-h-0 flex-col rounded-2xl bg-surface border border-line overflow-hidden">
        {panel}
      </aside>

      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="bottom" className="h-[75dvh] p-0 xl:hidden">
          <SheetHeader className="sr-only">
            <SheetTitle>{tSettings("title")}</SheetTitle>
            <SheetDescription>{tSettings("subtitle")}</SheetDescription>
          </SheetHeader>
          <ReaderPanel visibleKeys={visibleKeys} translationMap={translationMap} surahId={surahIdNum} inSheet />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FlowIndexRail({ activeSurahId }: { activeSurahId?: number }) {
  const tBrowser = useTranslations("browser");
  const [tab, setTab] = useState<"surahs" | "juz">("surahs");
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.arabic.includes(filter.trim()) ||
        String(s.id) === q
    );
  }, [filter]);

  const itemClass = (isCurrent: boolean) =>
    cn(
      "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg transition-colors duration-150 group",
      isCurrent ? "bg-accent-soft" : "hover:bg-ink/5"
    );

  return (
    <aside className="h-full flex flex-col rounded-2xl bg-surface border border-line overflow-hidden">
      <div className="p-3 border-b border-line space-y-2.5 flex-shrink-0">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "surahs" | "juz")}>
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="surahs" className="py-1">
              {tBrowser("surahs")}
            </TabsTrigger>
            <TabsTrigger value="juz" className="py-1">
              {tBrowser("juz")}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "surahs" && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-3 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={tBrowser("searchPlaceholder")}
              aria-label={tBrowser("searchPlaceholder")}
              className="h-8 ps-8 text-xs"
            />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 scrollbar-thin">
        {tab === "surahs" &&
          filtered.map((chapter) => {
            const isCurrent = activeSurahId === chapter.id;
            return (
              <Link
                key={chapter.id}
                href={`/${chapter.id}`}
                aria-current={isCurrent ? "page" : undefined}
                className={itemClass(isCurrent)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 text-center text-[11px] font-english tabular-nums text-ink-3 flex-shrink-0">
                    {chapter.id}
                  </span>
                  <span
                    dir="ltr"
                    className={cn(
                      "text-xs font-english truncate transition-colors duration-150",
                      isCurrent ? "text-ink font-medium" : "text-ink-2 group-hover:text-ink"
                    )}
                  >
                    {chapter.name}
                  </span>
                </div>
                <span
                  lang="ar"
                  dir="rtl"
                  className={cn(
                    "font-Scheherazade_New text-sm flex-shrink-0 transition-colors duration-150",
                    isCurrent ? "text-ink" : "text-ink-3 group-hover:text-ink-2"
                  )}
                >
                  {chapter.arabic}
                </span>
              </Link>
            );
          })}

        {tab === "juz" &&
          JUZ_START.map(([startS, startV], idx) => {
            const juzNum = idx + 1;
            return (
              <Link key={juzNum} href={`/${startS}?verse=${startV}`} className={itemClass(false)}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 text-center text-[11px] text-ink-3 font-english tabular-nums flex-shrink-0">
                    {juzNum}
                  </span>
                  <span className="text-xs text-ink-2 font-english group-hover:text-ink truncate transition-colors duration-150">
                    {tBrowser("juzNumber", { number: juzNum })}
                  </span>
                </div>
                <span dir="ltr" className="text-[11px] text-ink-3 font-english tabular-nums flex-shrink-0">
                  {startS}:{startV}
                </span>
              </Link>
            );
          })}
      </div>
    </aside>
  );
}

// ─── Verse share: "Share text" / "Share image" in the verse popover ───

function VerseShareButtons({
  verseKey,
  verseText,
  translation,
  surahName,
  arabicName,
}: {
  verseKey: string;
  verseText: string;
  translation: string;
  surahName: string;
  arabicName: string;
}) {
  const tShare = useTranslations("share");
  const { busy, shareAsText, shareAsImage } = useShareActions({
    text: `${verseText}${translation ? `\n\n\u201C${translation}\u201D` : ""}\n\n\u2014 ${surahName} ${verseKey}`,
    title: `${surahName} ${verseKey}`,
    filename: `verse-${verseKey.replace(":", "-")}.png`,
    makeImage: () => generateVerseShareImage({ verseText, translation, surahName, arabicName, verseKey }),
  });
  const cls =
    "px-3 py-1.5 rounded-lg text-xs font-english text-ink-2 hover:bg-ink/5 hover:text-ink disabled:opacity-50 transition-colors duration-150";
  return (
    <>
      <button onClick={(e) => { e.stopPropagation(); shareAsText(); }} disabled={!!busy} className={cls}>
        {tShare("shareText")}
      </button>
      <span className="w-px h-4 bg-line" />
      <button onClick={(e) => { e.stopPropagation(); shareAsImage(); }} disabled={!!busy} className={cls}>
        {busy === "image" ? tShare("making") : tShare("shareImage")}
      </button>
    </>
  );
}
