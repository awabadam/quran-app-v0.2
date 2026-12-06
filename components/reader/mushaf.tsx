"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { surahs, VERSE_COUNTS } from "@/lib/surahs";
import { useLocale, useTranslations } from "next-intl";
import VerseCount from "@/components/VerseCount";
import { BismillahMark } from "@/components/Bismillah";
import { useSettings, type ReadingTheme } from "@/context/SettingsContext";
import { cn } from "@/lib/utils";
import { MarginMark, type PageMark } from "./MushafMargin";

export type { PageMark } from "./MushafMargin";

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
  /** Plain Uthmani text of the word (search, copy, sajdah/rub detection). */
  text_uthmani?: string;
  /** Word-by-word gloss in the reader's language (English for Arabic). */
  translation?: { text: string | null };
  transliteration?: { text: string | null };
  /** Relative to https://audio.qurancdn.com/, e.g. "wbw/002_001_001.mp3". */
  audio_url?: string | null;
  /** KFGQPC V2 glyph for this word, drawn with the page's own font (V4 tajweed uses the same codes). */
  code_v2?: string;
}

export interface PageData {
  pageNumber: number;
  lines: Map<number, WordData[]>;
  loading: boolean;
  failed?: boolean;
  /** Language of the word glosses. */
  lang?: string;
  /** Juz / hizb / quarter starts and sajdah verses, by printed line. */
  marks?: PageMark[];
  /** Running head, as in the printed mushaf: the surah and juz the page opens in. */
  surahId?: number;
  juz?: number;
  /** Hizb and global rub' al-hizb (1–240) the page opens in (the phone position pill). */
  hizb?: number;
  rub?: number;
  /** Kept for callers: some printed-mushaf font for this page was ready at load time. */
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

// ─── Fonts ─────────────────────────────────────────────────────
// V2: one font per printed page, every word a single pre-shaped glyph, so lines come
// out exactly as wide as in the printed mushaf.
// V4 tajweed: the same glyph codes, coloured. COLRv1 with three embedded palettes
// (0 light, 1 dark, 2 sepia, matching quran.com), picked per theme with
// @font-palette-values. Browsers without COLRv1 (and Firefox in dark mode, as quran.com
// does) get the OT-SVG build baked for the theme.

const FONT_BASE = "https://quran.com/fonts/quran/hafs";
type FontStatus = "loading" | "ready" | "failed";
const fontStatus = new Map<string, FontStatus>();
const fontLoads = new Map<string, Promise<boolean>>();

export const mushafFontFamily = (page: number) => `qcf-v2-p${page}`;

function tajweedTech(theme: ReadingTheme): string {
  if (typeof window === "undefined") return "colrv1";
  const colr = typeof CSS !== "undefined" && CSS.supports?.("font-tech(color-COLRv1)");
  const firefox = /firefox/i.test(navigator.userAgent);
  return !colr || (firefox && theme === "dark") ? `ot-svg/${theme}` : "colrv1";
}

export function tajweedFontFamily(page: number, theme: ReadingTheme) {
  const tech = tajweedTech(theme);
  return tech === "colrv1" ? `qcf-v4-p${page}` : `qcf-v4-${theme}-p${page}`;
}

// The palettes' base ink is a fixed colour, not currentColor, so it is set to the theme's
// --ink; the ayah-marker ornament (entries 10/11) takes the user's accent. Palette rules
// can't read CSS variables, so the resolved colours are written in and rebuilt whenever
// the theme or accent changes.
const PALETTES: Record<ReadingTheme, { base: number; ink: string }> = {
  light: { base: 0, ink: "#141619" },
  dark: { base: 1, ink: "#edeef0" },
  sepia: { base: 2, ink: "#2b1f15" },
};

const tajweedFamilies = new Set<string>();
let paletteSerial = 0;
let watchingTheme = false;

function resolvedAccent(): string {
  const probe = document.createElement("span");
  probe.style.color = "var(--accent)";
  probe.style.display = "none";
  document.body.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color || "currentColor";
}

function renderTajweedPalettes() {
  if (!tajweedFamilies.size) return;
  let style = document.getElementById("qcf-tajweed-palettes") as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = "qcf-tajweed-palettes";
    document.head.appendChild(style);
  }
  const theme = (document.documentElement.dataset.theme as ReadingTheme) || "dark";
  const p = PALETTES[theme] ?? PALETTES.dark;
  const accent = resolvedAccent();
  // A fresh name each time makes the browser re-resolve the palette.
  const name = `--tj-${++paletteSerial}`;
  const families = [...tajweedFamilies].map((f) => `"${f}"`).join(",");
  style.textContent =
    `.qcf-tajweed{font-palette:${name}}\n` +
    `@font-palette-values ${name}{font-family:${families};base-palette:${p.base};` +
    `override-colors:0 ${p.ink},14 ${p.ink},10 ${accent},11 ${accent},13 ${accent},12 transparent}`;
}

function addTajweedPalettes(family: string) {
  tajweedFamilies.add(family);
  if (!watchingTheme) {
    watchingTheme = true;
    new MutationObserver(renderTajweedPalettes).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-accent", "style"],
    });
  }
  renderTajweedPalettes();
}

function loadFontFace(family: string, url: string, onLoaded?: () => void): Promise<boolean> {
  if (typeof document === "undefined" || !("fonts" in document)) return Promise.resolve(false);
  const pending = fontLoads.get(family);
  if (pending) return pending;
  fontStatus.set(family, "loading");
  const load = new FontFace(family, `url(${url})`, { display: "block" })
    .load()
    .then((loaded) => {
      document.fonts.add(loaded);
      onLoaded?.();
      fontStatus.set(family, "ready");
      return true;
    })
    .catch(() => {
      fontStatus.set(family, "failed");
      fontLoads.delete(family);
      return false;
    });
  fontLoads.set(family, load);
  return load;
}

/** The page's KFGQPC V2 font. */
export function loadMushafFont(pageNum: number): Promise<boolean> {
  // TTF, not woff2/woff: quran.com's compressed V2 builds have broken ayah-marker
  // outlines (stray teardrop fills). The TTF is served brotli-compressed (~110 KB).
  return loadFontFace(mushafFontFamily(pageNum), `${FONT_BASE}/v2/ttf/p${pageNum}.ttf`);
}

/** The page's KFGQPC V4 tajweed font for this theme's rendering tech. */
export function loadTajweedFont(pageNum: number, theme: ReadingTheme): Promise<boolean> {
  const family = tajweedFontFamily(pageNum, theme);
  const tech = tajweedTech(theme);
  return loadFontFace(family, `${FONT_BASE}/v4/${tech}/woff2/p${pageNum}.woff2`, () => {
    if (tech === "colrv1") addTajweedPalettes(family);
  });
}

const isReady = (family: string) => fontStatus.get(family) === "ready";

/** Which face a page draws with right now; starts loading the one it should use. */
function useMushafFace(pageNum: number) {
  const { showTajweed, theme } = useSettings();
  useSyncExternalStore(subscribeMushaf, () => mushafVersion, () => 0);
  const v4 = tajweedFontFamily(pageNum, theme);
  const v2 = mushafFontFamily(pageNum);
  const v4Failed = fontStatus.get(v4) === "failed";

  useEffect(() => {
    if (showTajweed && !isReady(v4) && fontStatus.get(v4) !== "failed") {
      loadTajweedFont(pageNum, theme).then(notifyMushaf);
    }
    // V2 stays the fallback while V4 loads, and if it fails.
    if ((!showTajweed || v4Failed) && !isReady(v2)) loadMushafFont(pageNum).then(notifyMushaf);
  }, [showTajweed, theme, pageNum, v4, v2, v4Failed]);

  if (showTajweed && isReady(v4)) return { family: v4, tajweed: true };
  if (isReady(v2)) return { family: v2, tajweed: false };
  return null;
}

// ─── Page data ─────────────────────────────────────────────────

/** Word glosses exist in English and Turkish; Arabic readers get the English gloss. */
export const wordLanguage = (locale: string) => (locale === "tr" ? "tr" : "en");

const RUB = "۞";
const SAJDAH = "۩";

interface ApiWord extends WordData {
  text_uthmani?: string;
}
interface ApiVerse {
  verse_key: string;
  juz_number: number;
  hizb_number: number;
  rub_el_hizb_number: number;
  sajdah_number: number | null;
  words: ApiWord[];
}

/** Marks come from the printed text itself: ۞ opens each quarter, ۩ closes a sajdah verse. */
function pageMarks(verses: ApiVerse[], pageNum: number): PageMark[] {
  const marks: PageMark[] = [];
  for (const verse of verses) {
    const first = verse.words.find((w) => w.char_type_name === "word");
    const opensQuarter = first?.text_uthmani?.startsWith(RUB) || verse.verse_key === "1:1";
    if (first && opensQuarter && first.page_number === pageNum) {
      const quarter = (verse.rub_el_hizb_number - 1) % 4;
      const kind = quarter === 0 ? ((verse.hizb_number - 1) % 2 === 0 ? "juz" : "hizb") : "rub";
      marks.push({
        line: first.line_number,
        kind,
        juz: verse.juz_number,
        hizb: verse.hizb_number,
        quarter,
        verseKey: verse.verse_key,
      });
    }
    if (verse.sajdah_number) {
      const at =
        verse.words.find((w) => w.text_uthmani?.includes(SAJDAH)) ??
        verse.words.find((w) => w.char_type_name === "end");
      if (at && at.page_number === pageNum) {
        marks.push({
          line: at.line_number,
          kind: "sajdah",
          juz: verse.juz_number,
          hizb: verse.hizb_number,
          quarter: 0,
          verseKey: verse.verse_key,
        });
      }
    }
  }
  return marks;
}

export async function loadMushafPage(
  pageNum: number,
  opts: { lang?: string; tajweed?: boolean; theme?: ReadingTheme } = {}
) {
  const lang = opts.lang ?? "en";
  const cached = mushafPages.get(pageNum);
  if (cached && !cached.failed && (cached.loading || cached.lang === lang)) return;
  // A page cached in another language keeps showing while the new glosses load.
  const refresh = !!cached && !cached.failed && !cached.loading;
  if (!refresh) {
    mushafPages.set(pageNum, { pageNumber: pageNum, lines: new Map(), loading: true, lang });
    notifyMushaf();
  }
  try {
    const fontReady =
      opts.tajweed && opts.theme
        ? loadTajweedFont(pageNum, opts.theme).then((ok) => ok || loadMushafFont(pageNum))
        : loadMushafFont(pageNum);
    const res = await fetch(
      `https://api.quran.com/api/v4/verses/by_page/${pageNum}?words=true&per_page=50` +
        `&word_fields=text_uthmani,code_v2&fields=juz_number,hizb_number,rub_el_hizb_number,sajdah_number` +
        `&language=${lang}`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const exactFont = await fontReady;
    const verses: ApiVerse[] = data.verses || [];
    const lines = new Map<number, WordData[]>();
    for (const verse of verses) {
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
          text_uthmani: word.text_uthmani,
          verse_key: verse.verse_key,
          translation: word.translation,
          transliteration: word.transliteration,
          audio_url: word.audio_url,
          code_v2: word.code_v2,
        });
      }
    }
    mushafPages.set(pageNum, {
      pageNumber: pageNum,
      lines,
      loading: false,
      lang,
      marks: pageMarks(verses, pageNum),
      surahId: verses[0] ? Number(String(verses[0].verse_key).split(":")[0]) : undefined,
      juz: verses[0]?.juz_number,
      // The quarter a page is known by is the one that runs to its end (a ۞ on the page
      // starts it), as printed-mushaf apps show it.
      hizb: verses[verses.length - 1]?.hizb_number,
      rub: verses[verses.length - 1]?.rub_el_hizb_number,
      exactFont,
    });
  } catch (err) {
    console.error(`Failed to fetch page ${pageNum}:`, err);
    if (!refresh) {
      mushafPages.set(pageNum, { pageNumber: pageNum, lines: new Map(), loading: false, failed: true });
    }
  }
  notifyMushaf();
}

export function useMushafPages() {
  const version = useSyncExternalStore(subscribeMushaf, () => mushafVersion, () => 0);
  const lang = wordLanguage(useLocale());
  const { showTajweed, theme } = useSettings();
  const getPage = useCallback((n: number): PageData | null => mushafPages.get(n) ?? null, []);
  const loadPage = useCallback(
    // Tajweed/theme only choose which font a first load waits for; cached pages never refetch.
    (n: number) => loadMushafPage(n, { lang, tajweed: showTajweed, theme }),
    [lang, showTajweed, theme]
  );
  return { version, getPage, loadPage };
}

// ─── Side space ────────────────────────────────────────────────

/**
 * Free horizontal space between the lines block and the nearest `[data-margin-bounds]`
 * ancestor (the Pages section, the Book page), so margin notes show only where they fit.
 */
function useSideSpace(ref: React.RefObject<HTMLDivElement | null>) {
  const [space, setSpace] = useState({ left: 0, right: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    const bounds = el?.closest<HTMLElement>("[data-margin-bounds]");
    if (!el || !bounds) return;
    const measure = () => {
      const a = el.getBoundingClientRect();
      const b = bounds.getBoundingClientRect();
      const left = Math.max(0, Math.round(a.left - b.left));
      const right = Math.max(0, Math.round(b.right - a.right));
      setSpace((s) => (s.left === left && s.right === right ? s : { left, right }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bounds);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return space;
}

/** Space a margin needs: a full label, or just the ornament. */
const LABEL_SPACE = 84;
const GLYPH_SPACE = 28;
const LEGEND_SPACE = 156;

export interface MarginFit {
  marks: "label" | "glyph" | null;
  legend: boolean;
}

// ─── Keyboard ──────────────────────────────────────────────────

const WORD = "[data-word-pos]";

/**
 * The word an arrow key moves to from `from`, in reading order across every rendered page
 * (a spread's facing page, the next page in Pages). The text is RTL: Left is the next
 * word, Right the previous; Up/Down take the nearest word on the line above/below.
 */
function wordFrom(from: HTMLElement, key: string): HTMLElement | null {
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const all = Array.from(document.querySelectorAll<HTMLElement>(WORD));
    const i = all.indexOf(from);
    return i < 0 ? null : (all[i + (key === "ArrowLeft" ? 1 : -1)] ?? null);
  }
  const lines = Array.from(document.querySelectorAll<HTMLElement>("[data-line]")).filter((l) => l.querySelector(WORD));
  const line = from.closest<HTMLElement>("[data-line]");
  const i = line ? lines.indexOf(line) : -1;
  const target = i < 0 ? null : lines[i + (key === "ArrowDown" ? 1 : -1)];
  if (!target) return null;
  const r = from.getBoundingClientRect();
  const x = r.left + r.width / 2;
  let best: HTMLElement | null = null;
  let bestDist = Infinity;
  for (const w of target.querySelectorAll<HTMLElement>(WORD)) {
    const b = w.getBoundingClientRect();
    const d = Math.abs(b.left + b.width / 2 - x);
    if (d < bestDist) [best, bestDist] = [w, d];
  }
  return best;
}

const ARROWS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);

/** A mushaf word has focus: its arrow keys move between words, not pages. */
export function isWordTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && target.matches(WORD);
}

// ─── Lines ─────────────────────────────────────────────────────

/**
 * The printed mushaf's own line breaks. The block is as wide as its longest line and
 * every full line justifies to that width, so both edges align without stretching
 * words across the page; only a short closing line is centred.
 *   fit:  Book — fills the page height, font sized by the caller.
 *   flow: Pages — natural height, surah headings where a surah starts mid-page.
 * Margin notes (juz/hizb/sajdah) hang off `marksSide`, the legend off `legendSide`,
 * each only where the space beside the block allows.
 */
export function MushafLines({
  page,
  variant,
  activeVerseKey,
  selectedVerseKey,
  selectedWordId,
  surahId,
  surahName,
  arabicName,
  verseTextMap,
  onWordClick,
  marksSide,
  legend,
  legendSide,
  onMarginFit,
  style,
  spread = false,
}: {
  page: PageData;
  variant: "fit" | "flow";
  activeVerseKey?: string | null;
  selectedVerseKey?: string | null;
  selectedWordId?: number | null;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  onWordClick?: (word: WordData, el: HTMLElement) => void;
  marksSide?: "left" | "right";
  legend?: React.ReactNode;
  legendSide?: "left" | "right";
  /** Reports what the margins could hold, so the caller can show the rest elsewhere. */
  onMarginFit?: (fit: MarginFit) => void;
  style?: React.CSSProperties;
  /** Fit variant: spread the lines over the full height (phones, like the printed page). */
  spread?: boolean;
}) {
  const { lines, pageNumber } = page;
  const face = useMushafFace(pageNumber);
  const exact = !!face;
  const blockRef = useRef<HTMLDivElement>(null);
  const space = useSideSpace(blockRef);
  const populatedLines = Array.from({ length: 15 }, (_, i) => i + 1)
    .map((lineNum) => ({ lineNum, words: lines.get(lineNum) || [] }))
    .filter((l) => l.words.length > 0);
  const isSparsePage = populatedLines.length <= 8;
  const flow = variant === "flow";

  // Roving tabindex: the page is one tab stop (the last word focused here, else its first
  // word); arrows move between words from there.
  const [tabWordId, setTabWordId] = useState<number | null>(null);
  const wordIds = populatedLines.flatMap((l) => l.words.filter((w) => w.char_type_name !== "end").map((w) => w.id));
  const rovingId = tabWordId !== null && wordIds.includes(tabWordId) ? tabWordId : wordIds[0];
  const onWordKey = (word: WordData, e: React.KeyboardEvent<HTMLElement>) => {
    if (!onWordClick || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) onWordClick(word, e.currentTarget);
    } else if (ARROWS.has(e.key)) {
      // The word's arrows, not the reader's page turn / scroll.
      e.preventDefault();
      e.stopPropagation();
      wordFrom(e.currentTarget, e.key)?.focus();
    }
  };

  const marksRoom = marksSide ? space[marksSide] : 0;
  const markMode = marksRoom >= LABEL_SPACE ? "label" : marksRoom >= GLYPH_SPACE ? "glyph" : null;
  const marksByLine = new Map<number, PageMark[]>();
  for (const m of page.marks ?? []) {
    if (!marksByLine.has(m.line)) marksByLine.set(m.line, []);
    marksByLine.get(m.line)!.push(m);
  }
  // The legend heads its margin in Pages (a page runs past the fold) and sits at the foot
  // of a Book page; it moves to the other end if margin notes already use that one.
  const lastLine = populatedLines[populatedLines.length - 1]?.lineNum ?? 15;
  const firstLine = populatedLines[0]?.lineNum ?? 1;
  const sharesSide = !!markMode && legendSide === marksSide;
  const notesNear = (from: number, to: number) =>
    sharesSide && (page.marks ?? []).some((m) => m.line >= from && m.line <= to);
  const legendRoom = legendSide ? space[legendSide] : 0;
  const ends = [
    { at: "top" as const, free: !notesNear(firstLine, firstLine + 6) },
    { at: "bottom" as const, free: !notesNear(lastLine - 6, lastLine) },
  ];
  if (!flow) ends.reverse();
  const legendAt = !legend || legendRoom < LEGEND_SPACE ? null : (ends.find((e) => e.free)?.at ?? null);

  const legendShown = !!legendAt;
  useEffect(() => {
    onMarginFit?.({ marks: markMode, legend: legendShown });
  }, [onMarginFit, markMode, legendShown]);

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
      ref={blockRef}
      lang="ar"
      dir="rtl"
      className={cn(
        "relative flex flex-col text-ink overflow-visible w-fit max-w-full self-center",
        !exact && "font-Scheherazade_New",
        face?.tajweed && "qcf-tajweed",
        flow ? "py-2" : "flex-1 min-h-0 py-1",
        isSparsePage
          ? cn("justify-center", flow ? "gap-[0.6em]" : "gap-3 sm:gap-4")
          : flow
            ? "gap-[0.55em]"
            : spread
              ? "justify-between"
              : "justify-center gap-[0.35em]"
      )}
      style={exact ? { ...style, fontFamily: `"${face!.family}", "Scheherazade New", serif` } : style}
    >
      {populatedLines.map(({ lineNum, words }, li) => {
        const first = words.find((w) => w.char_type_name === "word");
        // A surah opening on this line: its title (mid-page) and bismillah go right above it,
        // as in the printed mushaf. Pages draws its own intro above the reader's first page.
        const startsSurah = first && first.position === 1 && first.verse_key.endsWith(":1");
        const startSurahId = startsSurah ? Number(first!.verse_key.split(":")[0]) : 0;
        const startSurah = startsSurah ? surahs.find((x) => x.id === startSurahId) : undefined;
        const lineSurahId = first ? Number(first.verse_key.split(":")[0]) : surahId;
        const otherSurah = flow && surahId && lineSurahId !== surahId;
        const lineMarks = markMode ? marksByLine.get(lineNum) : undefined;
        return (
          <div key={lineNum} className="contents">
            {startsSurah && (!flow || li > 0 || startSurahId !== surahId) && (
              <div className={cn("flex flex-col items-center gap-2 self-stretch", li > 0 && "mt-[0.9em]")}>
                {(li > 0 || startSurahId !== surahId) && startSurah && (
                  <span className="text-[0.9em] text-ink-2 font-Scheherazade_New">{`سورة ${startSurah.arabic}`}</span>
                )}
                {startSurahId !== 1 && startSurahId !== 9 && (
                  <BismillahMark className="h-[1.3em] w-auto text-ink-2" />
                )}
              </div>
            )}
            <div
              data-line={lineNum}
              className={cn(
                "relative w-full flex items-center whitespace-nowrap overflow-visible",
                // V2 glyphs carry their own spacing; the gap is only a floor between words.
                exact ? "gap-x-[0.12em]" : "gap-x-[0.28em]",
                flow ? "leading-[1.7]" : "leading-[1.75]",
                // The tajweed palette ignores `color`, so other surahs dim by opacity.
                otherSurah && (face?.tajweed ? "opacity-55" : "text-ink-3"),
                isSparsePage || closesSurah(li) ? "justify-center" : "justify-between",
                isSparsePage && "flex-wrap"
              )}
            >
              {lineMarks && marksSide && (
                <MarginMark marks={lineMarks} side={marksSide} compact={markMode === "glyph"} />
              )}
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
                        glyph={exact && word.code_v2 ? <span className="leading-none text-accent">{word.code_v2}</span> : undefined}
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
                const isWord = selectedWordId === word.id;
                return (
                  <span
                    key={`${word.id}-${wi}`}
                    id={anchorId}
                    data-verse-key={word.verse_key}
                    data-word-pos={word.position}
                    onClick={onWordClick ? (e) => onWordClick(word, e.currentTarget) : undefined}
                    {...(onWordClick && {
                      role: "button",
                      tabIndex: word.id === rovingId ? 0 : -1,
                      "aria-haspopup": "dialog" as const,
                      "aria-label": word.translation?.text || word.text_uthmani || word.text,
                      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => onWordKey(word, e),
                      onFocus: () => setTabWordId(word.id),
                    })}
                    className={cn(
                      "inline-block overflow-visible rounded-sm transition-colors duration-200",
                      onWordClick &&
                        "cursor-pointer focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1",
                      isWord
                        ? "bg-ink/15"
                        : isReciting
                          ? "bg-accent-soft"
                          : isSelected
                            ? "bg-ink/[0.07]"
                            : ""
                    )}
                  >
                    {exact && word.code_v2 ? word.code_v2 : word.text_uthmani || word.text}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
      {legendAt && legendSide && (
        <div
          className={cn(
            "absolute w-32",
            legendAt === "bottom" ? "bottom-2" : "top-2",
            legendSide === "left" ? "right-[calc(100%+1.5rem)]" : "left-[calc(100%+1.5rem)]"
          )}
        >
          {legend}
        </div>
      )}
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
  selectedVerseKey,
  selectedWordId,
  onWordClick,
  legend,
  onMarginFit,
  folio,
  phone = false,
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
  selectedVerseKey?: string | null;
  selectedWordId?: number | null;
  onWordClick?: (word: WordData, el: HTMLElement) => void;
  /** Shown in this page's outer margin when it fits. */
  legend?: React.ReactNode;
  onMarginFit?: (fit: MarginFit) => void;
  /** Replaces the plain page number at the foot (phones put the page turn here). */
  folio?: React.ReactNode;
  /**
   * Phones: the page is the screen. No paper or running head (the reader's own top row
   * shows the surah and juz, its pill the page), slim margins, and the 15 lines spread
   * over the full height, as in the printed mushaf.
   */
  phone?: boolean;
}) {
  const t = useTranslations("surah");
  const tSurah = t;
  // Focus mode reads straight off the background; otherwise a quiet sheet of paper.
  const { focusMode } = useSettings();
  const paperClass = focusMode || phone ? "bg-transparent" : "bg-surface";
  const tMushaf = useTranslations("mushaf");
  const locale = useLocale();
  const roundedClass =
    position === "right"
      ? "rounded-2xl lg:rounded-l-none lg:rounded-r-2xl"
      : "rounded-l-2xl rounded-r-none";
  // The spread is always laid out right-to-left, so the spine stays physical.
  // One hairline down the middle of the spread; no frame around the pages.
  const spineClass = position === "right" ? "lg:border-l lg:border-l-line" : "";

  if (!pageData || pageData.loading) {
    return (
      <div
        className={`h-full min-h-0 ${paperClass} flex items-center justify-center ${roundedClass}`}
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
  const headSurah = pageData.surahId ? surahs.find((x) => x.id === pageData.surahId) : undefined;
  const isSparsePage = Array.from(lines.values()).filter((l) => l.length > 0).length <= 8;
  // The page grows the text into whatever room it has, up to the reader's font size.
  const cappedMax = Math.max(fontSize, isSparsePage ? 30 : 0);
  // Height: 15 lines at 1.75 leading (~26.25em) plus the page number / bismillah, with
  // some air above and below. Width: a full line is ~17.5em in the exact fonts (~20em in
  // the fallback); slightly under the maximum so the text never runs edge to edge.
  // (cq units here are the page's content box, so the header is inside 100cqh.)
  const byHeight = phone
    ? `calc((97cqh - 1rem) / ${isSparsePage ? 19 : 25})`
    : `calc((93cqh - 4.5rem) / ${isSparsePage ? 19 : 28})`;
  // The text block is 88% of the page; the longest exact lines run ~18em, fallback ~20em.
  // Phones: no margin notes (the ۞ is in the text, the pill names the quarter), so the
  // lines can run almost edge to edge.
  const byWidth = phone ? (pageData.exactFont ? "5.4cqw" : "4.8cqw") : pageData.exactFont ? "4.85cqw" : "4.35cqw";

  return (
    <div
      data-margin-bounds
      // Size containment: the text scales with this page's own height and width.
      style={{ containerType: "size" }}
      className={
        phone
          ? "h-full min-h-0 flex flex-col py-1 px-[2.5%]"
          : `h-full min-h-0 ${paperClass} ${spineClass} flex flex-col py-4 sm:py-5 lg:py-7 px-[6%] ${roundedClass}`
      }
    >
      {/* Head, text and folio share one column as wide as the text block, so the running
          head and the page number line up with the text edges. */}
      <div className="flex-1 min-h-0 flex flex-col self-center w-fit max-w-full">
      {/* Running head: surah at the start, juz at the end (RTL, like the printed page). */}
      {!phone && (
      <div dir="rtl" className="flex items-baseline justify-between gap-3 mb-[3.5cqh] flex-shrink-0 select-none">
        <span lang="ar" className="font-Scheherazade_New text-[13px] sm:text-[15px] leading-none text-ink-2 truncate">
          {headSurah ? `${tSurah("surahPrefix")} ${headSurah.arabic}` : ""}
        </span>
        <span dir={locale === "ar" ? "rtl" : "ltr"} className="text-[11px] font-english text-ink-3 whitespace-nowrap">
          {pageData.juz ? tMushaf("juz", { n: pageData.juz }) : ""}
        </span>
      </div>
      )}

      <MushafLines
        page={pageData}
        variant="fit"
        activeVerseKey={activeVerseKey}
        selectedVerseKey={selectedVerseKey}
        selectedWordId={selectedWordId}
        onWordClick={onWordClick}
        surahId={surahId}
        surahName={surahName}
        arabicName={arabicName}
        verseTextMap={verseTextMap}
        // Notes and legend go in the outer margin: right of the right page, left of the left.
        marksSide={phone ? undefined : position}
        legend={legend}
        legendSide={position}
        onMarginFit={onMarginFit}
        style={{ fontSize: `clamp(11px, min(${byHeight}, ${byWidth}), ${cappedMax}px)` }}
        spread={phone && !isSparsePage}
      />

      {/* Folio */}
      {!phone && (
        <div className="flex justify-center mt-[3.5cqh] flex-shrink-0">
          {folio ?? <span className="text-[11px] font-english text-ink-3 tabular-nums select-none">{pageNumber}</span>}
        </div>
      )}
      </div>
    </div>
  );
}
