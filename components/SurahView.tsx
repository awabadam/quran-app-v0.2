"use client";
import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useSettings, type ReadingMode } from "@/context/SettingsContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { useAudio } from "@/context/AudioContext";
import { surahs, surahLabel } from "@/lib/surahs";
import { useLocale, useTranslations } from "next-intl";
import { fetchChapterTranslation, useActiveResource, type ChapterTranslation } from "@/lib/translationCatalog";
import { BookOpen, FileText, Rows3, Languages, Maximize2, Minimize2, Palette, PanelLeft, PanelRight } from "lucide-react";
import AudioPlayer from "@/components/AudioPlayer";
import { useReadingNav } from "@/components/Navbar";
import { ReadingPanelButton } from "@/components/settings/ReadingPanel";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { type SurahMeta } from "@/components/SurahHeader";
import { cn } from "@/lib/utils";
import { FlowView } from "./reader/PagesView";
import { TranslationList } from "./reader/TranslationList";
import { LineView } from "./reader/LineView";
import dynamic from "next/dynamic";
import { FlowIndexRail } from "./reader/IndexRail";
import { useWordHighlight } from "./reader/useWordHighlight";
import { isControlTarget } from "./reader/utils";
import { FocusSlotsContext, PhoneFootContext, ReaderBarContext } from "./reader/focusSlots";
import { PhoneReaderFoot, PhoneReaderHead, PhoneReaderPanel } from "./reader/PhoneChrome";
import { onReaderGoto, setReaderPosition } from "./reader/position";
import { ShortcutsDialog } from "./reader/ShortcutsDialog";
import { useMinWidth } from "./reader/useMinWidth";

// Book (and its page-turn animation library) loads only for readers who use it.
const SpreadView = dynamic(() => import("./reader/BookView").then((m) => m.SpreadView), { ssr: false });
// A Book reader's saved mode is known before React runs: start that download right away.
try {
  if (typeof window !== "undefined" && localStorage.getItem("quran-reading-mode") === "spread") {
    void import("./reader/BookView");
  }
} catch {}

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

/** The translation actually on screen: its text, name and script direction travel together. */
interface ShownTranslation {
  map: Record<string, string>;
  label: string;
  lang?: string;
  dir: "rtl" | "ltr";
  /** A chosen translation is still loading (the default is shown meanwhile). */
  loading: boolean;
  /** The chosen translation failed to load; the default is shown instead. */
  failed: boolean;
}

/**
 * The server renders the locale default; when the reader picked another
 * translation, fetch it for this surah and swap it in. On error, keep the default.
 */
function useShownTranslation(surahId: number | undefined, serverMap: Record<string, string>): ShownTranslation {
  const active = useActiveResource("translations");
  const key = !active.isDefault && surahId ? `${active.id}:${surahId}` : null;
  const [result, setResult] = useState<{ key: string; data?: ChapterTranslation; failed?: boolean } | null>(null);

  useEffect(() => {
    if (!key || !surahId) return;
    let cancel = false;
    fetchChapterTranslation(surahId, active.id, active.lang)
      .then((data) => !cancel && setResult({ key, data }))
      .catch(() => !cancel && setResult({ key, failed: true }));
    return () => {
      cancel = true;
    };
    // active.lang is only a hint for direction detection; don't refetch when the catalogue arrives.
  }, [key]);

  const current = key && result?.key === key ? result : null;
  if (current?.data) {
    return { map: current.data.map, label: active.label, lang: active.lang, dir: current.data.dir, loading: false, failed: false };
  }
  return {
    map: serverMap,
    label: active.defaultLabel,
    lang: active.defaultLang,
    dir: "ltr",
    loading: !!key && !current,
    failed: !!current?.failed,
  };
}

// ─── Reader Shell ─────────────────────────────────────────────
// One layout for every mode. Pages / Lines / Book only swap the reading area;
// the index, toolbar, docked player and Translation/Settings panel never move.
//   desktop (xl): [index | toolbar · reading area · player | panel]
//   lg:           [index | toolbar · reading area · player]  panel → sheet
//   mobile:       [toolbar · reading area · player]  index + panel → sheets (tab bar)

// Reader columns by which side panels are shown ("<index><translation>"). The index
// column appears from lg, the translation column from xl. Spelled out for Tailwind.
const PANEL_COLUMNS: Record<string, string> = {
  "11": "lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_19rem]",
  "10": "lg:grid-cols-[15rem_minmax(0,1fr)]",
  "01": "xl:grid-cols-[minmax(0,1fr)_19rem]",
  "00": "",
};

const MODE_OPTIONS: { mode: ReadingMode; Icon: typeof FileText }[] = [
  { mode: "flow", Icon: FileText },
  { mode: "line", Icon: Rows3 },
  { mode: "spread", Icon: BookOpen },
];

// Toolbar buttons: one shape; "on" is always the accent tint.
const toolButton = "inline-flex h-8 items-center gap-1.5 px-2 md:px-2.5 rounded-lg text-xs font-english transition-colors duration-150";
const toolIdle = "text-ink-2 hover:text-ink hover:bg-ink/5";
const toolOn = "bg-accent-soft text-accent";
// Panels are on most of the time: their "on" is a quiet tint, so accent stays rare.
const toolPanelOn = "bg-ink/[0.06] text-ink";

function ReaderToolbar({
  onIndex,
  onTranslation,
  indexShown,
  translationShown,
  bar = false,
  onCenter,
}: {
  /** Render as the bar under the page (wide screens) instead of the row above it. */
  bar?: boolean;
  onCenter?: (el: HTMLElement | null) => void;
  onIndex: () => void;
  onTranslation: () => void;
  /** Whether the column is showing; undefined where it opens a sheet instead. */
  indexShown?: boolean;
  translationShown?: boolean;
}) {
  const { readingMode, setReadingMode, focusMode, setFocusMode, showTajweed, setShowTajweed } = useSettings();
  const tSettings = useTranslations("settings");
  const tNav = useTranslations("nav");

  if (focusMode) {
    // Kept faint so the page owns the screen; full strength on hover or keyboard focus.
    return (
      <div className="absolute top-2 end-2 z-10 flex items-center gap-0.5 opacity-40 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
        <ReadingPanelButton mode={readingMode} compact />
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          title={`${tSettings("exitFocus")} (Esc)`}
          aria-label={tSettings("exitFocus")}
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-ink-2 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
        >
          <Minimize2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  // On wide screens the controls form a bar under the page: index + layout at the start,
  // the view's own navigation in the middle, toggles at the end (labels once there's room).
  const label = bar ? "hidden min-[1400px]:inline" : "hidden md:inline";

  const start = (
    <>
      <button
        type="button"
        onClick={onIndex}
        aria-pressed={indexShown}
        aria-label={tNav("index")}
        title={`${indexShown === undefined ? tNav("index") : indexShown ? tNav("hideIndex") : tNav("showIndex")} ([)`}
        className={cn(toolButton, "hidden md:inline-flex", indexShown ? toolPanelOn : toolIdle)}
      >
        {/* Side panels follow the reading direction. */}
        <PanelLeft className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
        <span className={label}>{tNav("index")}</span>
      </button>

      <div
        role="radiogroup"
        aria-label={tSettings("layout")}
        className={cn("inline-flex items-center gap-0.5", !bar && "mx-auto md:mx-0")}
      >
        {MODE_OPTIONS.map(({ mode, Icon }, i) => {
          const active = readingMode === mode;
          return (
            <button
              key={mode}
              role="radio"
              aria-checked={active}
              onClick={() => setReadingMode(mode)}
              title={`${tSettings(mode)} (${i + 1})`}
              className={cn(
                "h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-english transition-colors duration-150",
                active ? "bg-accent-soft text-accent font-medium" : "text-ink-3 hover:text-ink"
              )}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tSettings(mode)}
            </button>
          );
        })}
      </div>
    </>
  );

  const end = (
    <div className="flex items-center gap-1">
      {readingMode !== "line" && (
        <button
          type="button"
          onClick={() => setShowTajweed(!showTajweed)}
          aria-pressed={showTajweed}
          aria-label={tSettings("tajweed")}
          title={`${tSettings("tajweed")} (T)`}
          className={cn(toolButton, showTajweed ? toolOn : toolIdle)}
        >
          <Palette className="w-3.5 h-3.5" aria-hidden="true" />
          <span className={label}>{tSettings("tajweedShort")}</span>
        </button>
      )}
      <span className="hidden md:contents">
        <ReadingPanelButton mode={readingMode} compact={bar} />
      </span>
      <button
        type="button"
        onClick={onTranslation}
        aria-pressed={translationShown}
        aria-label={tSettings("translation")}
        title={`${
          translationShown === undefined
            ? tSettings("translation")
            : translationShown
              ? tNav("hideTranslationPanel")
              : tNav("showTranslationPanel")
        } (])`}
        className={cn(toolButton, "hidden md:inline-flex", translationShown ? toolPanelOn : toolIdle)}
      >
        <PanelRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
        <span className={label}>{tSettings("translation")}</span>
      </button>
      <button
        type="button"
        onClick={() => setFocusMode(true)}
        aria-label={tSettings("focus")}
        title={`${tSettings("focus")} (F)`}
        className={cn(toolButton, toolIdle)}
      >
        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span className={label}>{tSettings("focus")}</span>
      </button>
    </div>
  );

  if (bar) {
    return (
      <div className="flex-shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-3 min-h-10">
        <div className="flex items-center gap-2 justify-self-start">{start}</div>
        <div ref={onCenter} className="flex items-center justify-center gap-5" />
        <div className="justify-self-end">{end}</div>
      </div>
    );
  }

  return (
    <div className="flex-shrink-0 flex items-center justify-between gap-2">
      <div className="contents md:flex md:items-center md:gap-2">{start}</div>
      {end}
    </div>
  );
}

/** Translation of the verses in view. Desktop: right column. Smaller screens: a sheet. */
function ReaderPanel({
  visibleKeys,
  translation,
  surahId,
  inSheet = false,
}: {
  visibleKeys: string[];
  translation: ShownTranslation;
  surahId?: number;
  inSheet?: boolean;
}) {
  const { activeVerseKey, playSurah } = useAudio();
  const t = useTranslations("surah");
  const tSettings = useTranslations("settings");

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className={cn("flex-shrink-0 flex items-center justify-between gap-2 px-4", inSheet ? "h-12 pe-12" : "h-8 mb-2")}>
        <span className="flex items-center gap-2 min-w-0 text-xs font-medium text-ink-2 font-english">
          <Languages className="w-3.5 h-3.5 text-ink-3 flex-shrink-0" aria-hidden="true" />
          <span className="truncate">{tSettings("translation")}</span>
        </span>
        <span
          className={cn("text-[11px] text-ink-3 font-english truncate", translation.loading && "animate-pulse")}
          title={translation.failed ? tSettings("translationFallback") : undefined}
          aria-live="polite"
        >
          {translation.loading ? tSettings("loadingTranslation") : <bdi>{translation.label}</bdi>}
        </span>
      </div>

      <div className="flex-1 min-h-0">
        <TranslationList
          verseKeys={visibleKeys}
          translationMap={translation.map}
          lang={translation.lang}
          dir={translation.dir}
          activeVerseKey={activeVerseKey}
          emptyLabel={t("loadingPage")}
          onPlay={(verseKey) => {
            const vSurahId = Number(verseKey.split(":")[0]) || surahId;
            if (vSurahId) playSurah(vSurahId, verseKey);
          }}
        />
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
  const {
    ready,
    fontSize,
    setFontSize,
    readingMode,
    setReadingMode,
    focusMode,
    setFocusMode,
    showTajweed,
    setShowTajweed,
    showIndexPanel,
    setShowIndexPanel,
    showTranslationPanel,
    setShowTranslationPanel,
  } = useSettings();
  // The index is a column from lg, the translation from xl; narrower, both open as sheets.
  const lg = useMinWidth(1024);
  const xl = useMinWidth(1280);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const locale = useLocale();

  // Focus mode on wide screens: side columns for the key, page info and player.
  const sideColumns = focusMode && xl && readingMode !== "line";
  const [leftSlot, setLeftSlot] = useState<HTMLElement | null>(null);
  const [rightSlot, setRightSlot] = useState<HTMLElement | null>(null);
  const focusSlots = useMemo(
    () => (sideColumns ? { left: leftSlot, right: rightSlot } : { left: null, right: null }),
    [sideColumns, leftSlot, rightSlot]
  );
  useWordHighlight();

  // Esc leaves focus mode (unless a dialog/popover is handling it).
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog]")) setFocusMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode, setFocusMode]);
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
  const translation = useShownTranslation(surahIdNum, translationMap);

  const verseTextMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const v of verses || []) {
      if (v.verse_key && v.text_uthmani) {
        map[v.verse_key] = v.text_uthmani;
      }
    }
    return map;
  }, [verses]);

  // Phones (below md, outside focus mode): the reader's own head and foot rows replace the
  // site header, tab bar, toolbar and docked player; the rest is in a panel a tap away.
  // Shown and hidden with CSS (no flash on the prerendered page); the hook only says
  // whether a view should put its controls in the foot.
  const phone = !useMinWidth(768);
  const phoneChrome = !focusMode;
  const [phonePanel, setPhonePanel] = useState(false);
  const [phoneFoot, setPhoneFoot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!phone || focusMode) setPhonePanel(false);
  }, [phone, focusMode]);
  useEffect(() => {
    if (!phonePanel) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPhonePanel(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phonePanel]);
  // A tap on the page (not on a word, a control or the end of a drag) shows or hides the panel.
  const popoverWasOpen = useRef(false);
  const onReadingPointerDown = () => {
    popoverWasOpen.current = !!document.querySelector("[data-radix-popper-content-wrapper]");
  };
  const onReadingClick = (e: React.MouseEvent) => {
    if (!phone || focusMode || popoverWasOpen.current) return;
    if ((e.target as HTMLElement).closest("[data-word-pos], button, a, input, summary, details, [role=dialog]")) return;
    setPhonePanel((v) => !v);
  };

  // Lines has no pages of its own: its position is the first verse in view.
  const verseByKey = useMemo(() => new Map((verses || []).map((v: any) => [v.verse_key, v])), [verses]);
  useEffect(() => {
    if (readingMode !== "line") return;
    const v: any = verseByKey.get(visibleKeys[0]);
    if (!v) return;
    setReaderPosition({
      page: v.page_number,
      surahId: surahIdNum,
      juz: v.juz_number,
      hizb: v.hizb_number,
      rub: v.rub_el_hizb_number,
      verseKey: v.verse_key,
    });
  }, [readingMode, visibleKeys, verseByKey, surahIdNum]);
  useEffect(() => {
    if (readingMode !== "line") return;
    onReaderGoto((page) => {
      const i = (verses || []).findIndex((v: any) => v.page_number >= page);
      if (i >= 0) document.getElementById(`line-${i + 1}`)?.scrollIntoView({ block: "start" });
    });
    return () => onReaderGoto(null);
  }, [readingMode, verses]);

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

  // Wide screens (outside focus mode): the controls sit in a bar under the page.
  const controlBar = lg && !focusMode;
  const [barCenter, setBarCenter] = useState<HTMLElement | null>(null);
  const panelOpen = readingNav?.readerPanelOpen ?? false;
  const setPanelOpen = readingNav?.setReaderPanelOpen ?? (() => {});
  // "Index" and "Translation" always mean the same thing: show or hide that panel,
  // as a column where there's room, otherwise as a sheet.
  const toggleIndex = useCallback(() => {
    if (lg) setShowIndexPanel(!showIndexPanel);
    else readingNav?.setSideMenuOpen(true);
  }, [lg, showIndexPanel, setShowIndexPanel, readingNav]);
  const toggleTranslation = useCallback(() => {
    if (xl) setShowTranslationPanel(!showTranslationPanel);
    else setPanelOpen(!panelOpen);
  }, [xl, showTranslationPanel, setShowTranslationPanel, panelOpen, setPanelOpen]);

  const toolbar = (
    <ReaderToolbar
      onIndex={toggleIndex}
      onTranslation={toggleTranslation}
      indexShown={lg ? showIndexPanel : undefined}
      translationShown={xl ? showTranslationPanel : undefined}
      bar={controlBar}
      onCenter={setBarCenter}
    />
  );

  // Reader shortcuts (the full list is behind "?").
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isControlTarget(e.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      const key = e.key.toLowerCase();
      if (key === "?") setShortcutsOpen(true);
      else if (key === "f") setFocusMode(!focusMode);
      else if (key === "t" && readingMode !== "line") setShowTajweed(!showTajweed);
      else if (key === "-") setFontSize(Math.max(18, fontSize - 2));
      else if (key === "=" || key === "+") setFontSize(Math.min(60, fontSize + 2));
      else if (key === "1" || key === "2" || key === "3") setReadingMode(MODE_OPTIONS[Number(key) - 1].mode);
      else if (focusMode) return;
      else if (key === "[") toggleIndex();
      else if (key === "]") toggleTranslation();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    focusMode, setFocusMode, readingMode, setReadingMode, showTajweed, setShowTajweed,
    fontSize, setFontSize, toggleIndex, toggleTranslation,
  ]);
  const tSettings = useTranslations("settings");

  const shared = { surahId: surahIdNum, surahName: surah ? surahLabel(surah, locale) : undefined, arabicName: surah?.arabic };

  // Nothing mounts until the saved mode is known, so a Book or Lines reader never starts
  // fetching (and laying out) the default Pages view first.
  const readingArea = !ready ? null :
    readingMode === "spread" && surahPages ? (
      <SpreadView
        key="spread"
        surahPages={surahPages}
        showBismillah={showBismillah}
        fontSize={fontSize}
        verseTextMap={verseTextMap}
        translationMap={translation.map}
        pageMap={pageMap}
        onProgress={saveProgress}
        onVisibleChange={setVisibleKeys}
        {...shared}
      />
    ) : readingMode === "line" ? (
      <LineView
        key="line"
        verses={verses}
        fontSize={fontSize}
        translationMap={translation.map}
        translationLang={translation.lang}
        translationDir={translation.dir}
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
        translationMap={translation.map}
        verseTextMap={verseTextMap}
        meta={meta}
        onVisibleChange={setVisibleKeys}
        {...shared}
      />
    );

  const panel = <ReaderPanel visibleKeys={visibleKeys} translation={translation} surahId={surahIdNum} />;

  const localeDir = locale === "ar" ? "rtl" : "ltr";

  return (
    <FocusSlotsContext.Provider value={focusSlots}>
    <div
      // Side columns are placed physically (key left, controls right) in every locale.
      dir={sideColumns ? "ltr" : undefined}
      className={cn(
        "fixed inset-x-0 z-20 bg-bg grid grid-cols-1 gap-2 lg:gap-3 p-2 lg:p-3",
        // Focus mode: nothing but the page, the exit button and a minimal player
        // (the navbar and tab bar hide themselves too). On wide screens the empty
        // sides hold the tajweed key, the page counter and the player.
        focusMode
          ? sideColumns
            ? // The middle column is as wide as a spread of full-height pages (~0.67 w/h each) plus flip buttons.
              "inset-y-0 grid-cols-[minmax(13rem,1fr)_minmax(0,calc((100dvh-1.5rem)*1.34+6rem))_minmax(13rem,1fr)] gap-x-6"
            : "inset-y-0 lg:px-[max(0.75rem,calc((100vw-64rem)/2))]"
          : cn(
              // Phones: the whole screen (no site header or tab bar on a surah page).
              "inset-y-0 md:top-14 max-md:p-0 max-md:gap-0 max-md:pt-[env(safe-area-inset-top)] max-md:pb-[env(safe-area-inset-bottom)]",
              PANEL_COLUMNS[`${showIndexPanel ? 1 : 0}${showTranslationPanel ? 1 : 0}`]
            )
      )}
    >
      {sideColumns && (
        // Hugs the page (physical right edge of the left column) in every locale.
        <div className="min-h-0 flex flex-col justify-center items-end overflow-y-auto scrollbar-thin py-6">
          <div ref={setLeftSlot} dir={localeDir} />
        </div>
      )}
      {!focusMode && (
        <div className={cn("hidden min-h-0", showIndexPanel && "lg:block")}>
          <FlowIndexRail activeSurahId={surahIdNum} />
        </div>
      )}

      <section
        dir={sideColumns ? localeDir : undefined}
        className={cn("relative min-h-0 min-w-0 flex flex-col gap-2", phoneChrome && "max-md:gap-0")}
      >
        {phoneChrome && (
          <div className="md:hidden">
            <PhoneReaderHead
              surahId={surahIdNum}
              surahName={surah?.name}
              arabicName={surah?.arabic}
              verseTextMap={verseTextMap}
              menuOpen={phonePanel}
              onMenu={() => setPhonePanel((v) => !v)}
            />
          </div>
        )}
        {!controlBar && <div className={cn("contents", phoneChrome && "max-md:hidden")}>{toolbar}</div>}
        <ReaderBarContext.Provider value={controlBar ? barCenter : null}>
          <PhoneFootContext.Provider value={phone && phoneChrome ? phoneFoot : null}>
            <div
              className="flex-1 min-h-0 relative overflow-hidden"
              onPointerDownCapture={onReadingPointerDown}
              onClick={onReadingClick}
            >
              {readingArea}
            </div>
          </PhoneFootContext.Provider>
        </ReaderBarContext.Provider>
        {controlBar && toolbar}
        {!sideColumns && (
          <div className={cn(phoneChrome && "max-md:hidden")}>
            <AudioPlayer docked minimal={focusMode} />
          </div>
        )}
        {phoneChrome && (
          <div className="md:hidden">
            <PhoneReaderFoot
              panelOpen={phonePanel}
              onTogglePanel={() => setPhonePanel((v) => !v)}
              footRef={setPhoneFoot}
            />
          </div>
        )}
        {phoneChrome && phone && phonePanel && (
          <PhoneReaderPanel startPage={surahPages?.[0]} endPage={surahPages?.[1]} onClose={() => setPhonePanel(false)} />
        )}
      </section>

      {sideColumns && (
        // Hugs the page (physical left edge of the right column) in every locale.
        <div className="min-h-0 flex flex-col justify-center items-start gap-5 overflow-y-auto scrollbar-thin py-6">
          <div ref={setRightSlot} dir={localeDir} className="empty:hidden" />
          <AudioPlayer docked minimal />
        </div>
      )}

      {!focusMode && (
        <aside className={cn("hidden min-h-0 flex-col overflow-hidden", showTranslationPanel && "xl:flex")}>
          {panel}
        </aside>
      )}

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="bottom" className={cn("h-[75dvh] p-0", !focusMode && "xl:hidden")}>
          <SheetHeader className="sr-only">
            <SheetTitle>{tSettings("translation")}</SheetTitle>
            <SheetDescription>{translation.label}</SheetDescription>
          </SheetHeader>
          <ReaderPanel visibleKeys={visibleKeys} translation={translation} surahId={surahIdNum} inSheet />
        </SheetContent>
      </Sheet>
    </div>
    </FocusSlotsContext.Provider>
  );
}
