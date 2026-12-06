"use client";
import { useEffect, useState, useMemo, useRef, useCallback, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSettings, type ReadingMode } from "@/context/SettingsContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { useAudio } from "@/context/AudioContext";
import { surahs, JUZ_START, VERSE_COUNTS } from "@/lib/surahs";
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
  Languages,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import VerseCount from "./VerseCount";
import AudioPlayer from "./AudioPlayer";
import { useReadingNav } from "./Navbar";
import { ToggleRow } from "./settings/SettingsControls";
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
  const tAudio = useTranslations("audio");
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

  useEffect(() => {
    if (!surahId) return;
    let cancel = false;
    fetchChapterTafsir(surahId, tafsir.id)
      .then((map) => {
        if (!cancel) setTafsirMap(map);
      })
      .catch(() => {});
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
  /** KFGQPC V2 glyph for this word, drawn with the page's own font. */
  code_v2?: string;
}

interface PageData {
  pageNumber: number;
  lines: Map<number, WordData[]>;
  loading: boolean;
  failed?: boolean;
  /** The page's printed-mushaf font loaded; otherwise words fall back to Scheherazade. */
  exactFont?: boolean;
}

// One cache for every mode, so switching Pages <-> Book never refetches a page.
const mushafPages = new Map<number, PageData>();
const mushafListeners = new Set<() => void>();
let mushafVersion = 0;
function notifyMushaf() {
  mushafVersion++;
  mushafListeners.forEach((l) => l());
}
function subscribeMushaf(l: () => void) {
  mushafListeners.add(l);
  return () => {
    mushafListeners.delete(l);
  };
}

const mushafFontFamily = (page: number) => `qcf-v2-p${page}`;

/**
 * Each printed page has its own KFGQPC V2 font in which every word is one pre-shaped
 * glyph, so lines come out exactly as wide as in the printed mushaf.
 */
function loadMushafFont(pageNum: number): Promise<boolean> {
  if (typeof document === "undefined" || !("fonts" in document)) return Promise.resolve(false);
  const family = mushafFontFamily(pageNum);
  for (const face of Array.from(document.fonts)) {
    if (face.family === family && face.status === "loaded") return Promise.resolve(true);
  }
  const face = new FontFace(family, `url(https://quran.com/fonts/quran/hafs/v2/woff2/p${pageNum}.woff2)`, {
    display: "block",
  });
  return face
    .load()
    .then((loaded) => {
      document.fonts.add(loaded);
      return true;
    })
    .catch(() => false);
}

async function loadMushafPage(pageNum: number) {
  const cached = mushafPages.get(pageNum);
  if (cached && !cached.failed) return;
  mushafPages.set(pageNum, { pageNumber: pageNum, lines: new Map(), loading: true });
  notifyMushaf();
  try {
    const fontReady = loadMushafFont(pageNum);
    const res = await fetch(
      `https://api.quran.com/api/v4/verses/by_page/${pageNum}?words=true&per_page=50&word_fields=text_uthmani,code_v2`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const exactFont = await fontReady;
    const lines = new Map<number, WordData[]>();
    for (const verse of data.verses || []) {
      for (const word of verse.words || []) {
        if (word.page_number !== pageNum) continue;
        if (!lines.has(word.line_number)) lines.set(word.line_number, []);
        lines.get(word.line_number)!.push({
          id: word.id,
          position: word.position,
          line_number: word.line_number,
          page_number: word.page_number,
          char_type_name: word.char_type_name,
          text: word.text,
          verse_key: verse.verse_key,
          translation: word.translation,
          code_v2: word.code_v2,
        });
      }
    }
    mushafPages.set(pageNum, { pageNumber: pageNum, lines, loading: false, exactFont });
  } catch (err) {
    console.error(`Failed to fetch page ${pageNum}:`, err);
    mushafPages.set(pageNum, { pageNumber: pageNum, lines: new Map(), loading: false, failed: true });
  }
  notifyMushaf();
}

function useMushafPages() {
  const version = useSyncExternalStore(subscribeMushaf, () => mushafVersion, () => 0);
  const getPage = useCallback((n: number): PageData | null => mushafPages.get(n) ?? null, []);
  return { version, getPage, loadPage: loadMushafPage };
}

/**
 * The printed mushaf's own line breaks. The block is as wide as its longest line and
 * every full line justifies to that width, so both edges align without stretching
 * words across the page; only a short closing line is centred.
 *   fit:  Book — fills the page height, font sized by the caller.
 *   flow: Pages — natural height, surah headings where a surah starts mid-page.
 */
function MushafLines({
  page,
  variant,
  activeVerseKey,
  selectedVerseKey,
  surahId,
  surahName,
  arabicName,
  verseTextMap,
  onWordClick,
  style,
}: {
  page: PageData;
  variant: "fit" | "flow";
  activeVerseKey?: string | null;
  selectedVerseKey?: string | null;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  onWordClick?: (verseKey: string, el: HTMLElement) => void;
  style?: React.CSSProperties;
}) {
  const { lines, pageNumber } = page;
  const exact = !!page.exactFont;
  const populatedLines = Array.from({ length: 15 }, (_, i) => i + 1)
    .map((lineNum) => ({ lineNum, words: lines.get(lineNum) || [] }))
    .filter((l) => l.words.length > 0);
  const isSparsePage = populatedLines.length <= 8;
  const flow = variant === "flow";

  // A line is short only where a surah ends on it (the printed mushaf sets every other
  // line full width): centre those, justify the rest.
  const closesSurah = (li: number) => {
    const words = populatedLines[li].words;
    const lastEnd = [...words].reverse().find((w) => w.char_type_name === "end");
    if (!lastEnd) return false;
    const [sid, vno] = lastEnd.verse_key.split(":").map(Number);
    if (vno !== VERSE_COUNTS[sid - 1]) return false;
    return words[words.length - 1] === lastEnd;
  };
  const seenVerse = new Set<string>();

  return (
    <div
      lang="ar"
      dir="rtl"
      className={cn(
        "flex flex-col text-ink overflow-visible",
        !exact && "font-Scheherazade_New",
        flow ? "py-2" : "flex-1 min-h-0 py-1",
        isSparsePage
          ? cn("justify-center", flow ? "gap-[0.6em]" : "gap-3 sm:gap-4")
          : cn("w-fit max-w-full self-center", flow ? "gap-[0.55em]" : "justify-center gap-[0.35em]")
      )}
      style={exact ? { ...style, fontFamily: `"${mushafFontFamily(pageNumber)}", "Scheherazade New", serif` } : style}
    >
      {populatedLines.map(({ lineNum, words }, li) => {
        const first = words.find((w) => w.char_type_name === "word");
        const startsSurah = flow && first && first.position === 1 && first.verse_key.endsWith(":1");
        const startSurahId = startsSurah ? Number(first!.verse_key.split(":")[0]) : 0;
        const startSurah = startsSurah ? surahs.find((x) => x.id === startSurahId) : undefined;
        const lineSurahId = first ? Number(first.verse_key.split(":")[0]) : surahId;
        const otherSurah = flow && surahId && lineSurahId !== surahId;
        return (
          <div key={lineNum} className="contents">
            {startsSurah && (li > 0 || startSurahId !== surahId) && (
              <div className={cn("flex flex-col items-center gap-2 self-stretch", li > 0 && "mt-[0.9em]")}>
                {startSurahId !== surahId && startSurah && (
                  <span className="text-[0.9em] text-ink-2">{`سورة ${startSurah.arabic}`}</span>
                )}
                {startSurahId !== 1 && startSurahId !== 9 && (
                  <BismillahMark className="h-[1.3em] w-auto text-ink-2" />
                )}
              </div>
            )}
            <div
              className={cn(
                "w-full flex items-center whitespace-nowrap overflow-visible",
                // V2 glyphs carry their own spacing; the gap is only a floor between words.
                exact ? "gap-x-[0.12em]" : "gap-x-[0.28em]",
                flow ? "leading-[2]" : "leading-[1.65]",
                otherSurah && "text-ink-3",
                isSparsePage || closesSurah(li) ? "justify-center" : "justify-between",
                isSparsePage && "flex-wrap"
              )}
            >
              {words.map((word, wi) => {
                const isReciting = activeVerseKey === word.verse_key;
                const isSelected = selectedVerseKey === word.verse_key;
                const [wordSurahStr, wordVerseStr] = (word.verse_key || "").split(":");
                const wordSurahId = parseInt(wordSurahStr || "0", 10) || surahId;
                if (word.char_type_name === "end") {
                  const verseNum = parseInt(wordVerseStr || "0", 10);
                  const matchedSurah =
                    wordSurahId === surahId
                      ? { name: surahName, arabic: arabicName }
                      : surahs.find((x) => x.id === wordSurahId);
                  return (
                    <span key={`${word.id}-${wi}`} className="inline-flex items-center leading-none">
                      <VerseCount
                        mark="page"
                        count={verseNum}
                        surahId={wordSurahId}
                        surahName={matchedSurah?.name}
                        arabicName={matchedSurah?.arabic}
                        verseText={verseTextMap?.[word.verse_key]}
                        glyph={exact && word.code_v2 ? <span className="leading-none">{word.code_v2}</span> : undefined}
                      />
                    </span>
                  );
                }
                // First word of each verse of this surah carries the verse-N anchor (deep links, auto-scroll).
                const anchorId =
                  flow && wordSurahId === surahId && !seenVerse.has(word.verse_key)
                    ? `verse-${wordVerseStr}`
                    : undefined;
                if (anchorId) seenVerse.add(word.verse_key);
                return (
                  <span
                    key={`${word.id}-${wi}`}
                    id={anchorId}
                    data-verse-key={word.verse_key}
                    onClick={onWordClick ? (e) => onWordClick(word.verse_key, e.currentTarget) : undefined}
                    className={cn(
                      "inline-block overflow-visible rounded-sm transition-colors duration-200",
                      onWordClick && "cursor-pointer",
                      isReciting ? "bg-accent-soft" : isSelected ? "bg-ink/10" : ""
                    )}
                  >
                    {exact && word.code_v2 ? word.code_v2 : word.text}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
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
  const isSparsePage = Array.from(lines.values()).filter((l) => l.length > 0).length <= 8;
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

      <MushafLines
        page={pageData}
        variant="fit"
        activeVerseKey={activeVerseKey}
        surahId={surahId}
        surahName={surahName}
        arabicName={arabicName}
        verseTextMap={verseTextMap}
        // A full line is ~17.5em in the exact V2 font (~20em in the fallback), so these
        // fractions of the page width keep every line inside it.
        style={{ fontSize: `clamp(11px, min(2.05vh, ${pageData.exactFont ? "5.9cqw" : "4.6cqw"}), ${cappedMax}px)` }}
      />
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
        <Languages className="w-3.5 h-3.5" aria-hidden="true" />
        {tSettings("translation")}
      </button>
      <span className="hidden xl:block" />
    </div>
  );
}

/** Translation of the verses in view. Desktop: right column. Smaller screens: a sheet. */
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

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className={cn("h-12 px-4 border-b border-line flex-shrink-0 flex items-center justify-between gap-2", inSheet && "pe-12")}>
        <span className="flex items-center gap-2 min-w-0 text-xs font-medium text-ink-2 font-english">
          <Languages className="w-3.5 h-3.5 text-ink-3 flex-shrink-0" aria-hidden="true" />
          <span className="truncate">{tSettings("translation")}</span>
        </span>
        <span className="text-[11px] text-ink-3 font-english truncate">{tSettings("saheehInternational")}</span>
      </div>

      <div className="flex-1 min-h-0">
        {showTranslation ? (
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
        surahPages={surahPages ?? [pageMap[`${surahId}:1`] || 1, pageMap[`${surahId}:1`] || 1]}
        pageMap={pageMap}
        fontSize={fontSize}
        translationMap={translationMap}
        verseTextMap={verseTextMap}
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
            <SheetTitle>{tSettings("translation")}</SheetTitle>
            <SheetDescription>{tSettings("saheehInternational")}</SheetDescription>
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
