"use client";
import { useCallback, useSyncExternalStore } from "react";
import { surahs, VERSE_COUNTS } from "@/lib/surahs";
import { useTranslations } from "next-intl";
import VerseCount from "@/components/VerseCount";
import { BismillahMark } from "@/components/Bismillah";
import { cn } from "@/lib/utils";

// ─── Mushaf Page (15-line faithful layout) ────────────────────

export interface WordData {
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

export interface PageData {
  pageNumber: number;
  lines: Map<number, WordData[]>;
  loading: boolean;
  failed?: boolean;
  /** The page's printed-mushaf font loaded; otherwise words fall back to Scheherazade. */
  exactFont?: boolean;
}

// One cache for every mode, so switching Pages <-> Book never refetches a page.
export const mushafPages = new Map<number, PageData>();
export const mushafListeners = new Set<() => void>();
export let mushafVersion = 0;
export function notifyMushaf() {
  mushafVersion++;
  mushafListeners.forEach((l) => l());
}
export function subscribeMushaf(l: () => void) {
  mushafListeners.add(l);
  return () => {
    mushafListeners.delete(l);
  };
}

export const mushafFontFamily = (page: number) => `qcf-v2-p${page}`;

/**
 * Each printed page has its own KFGQPC V2 font in which every word is one pre-shaped
 * glyph, so lines come out exactly as wide as in the printed mushaf.
 */
export function loadMushafFont(pageNum: number): Promise<boolean> {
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

export async function loadMushafPage(pageNum: number) {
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

export function useMushafPages() {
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
export function MushafLines({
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
                    data-word-pos={word.position}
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

export function MushafPage({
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
