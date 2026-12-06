"use client";
import { useEffect, useState, useMemo, useCallback } from "react";
import { useSettings, type ReadingMode } from "@/context/SettingsContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { useAudio } from "@/context/AudioContext";
import { surahs } from "@/lib/surahs";
import { useLocale, useTranslations } from "next-intl";
import { fetchChapterTranslation, useActiveResource, type ChapterTranslation } from "@/lib/translationCatalog";
import { BookOpen, FileText, List, Rows3, Languages, Maximize2, Minimize2, Palette, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";
import AudioPlayer from "@/components/AudioPlayer";
import { useReadingNav } from "@/components/Navbar";
import { ToggleRow } from "@/components/settings/SettingsControls";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { type SurahMeta } from "@/components/SurahHeader";
import { cn } from "@/lib/utils";
import { FlowView } from "./reader/PagesView";
import { TranslationList } from "./reader/TranslationList";
import { LineView } from "./reader/LineView";
import { SpreadView } from "./reader/BookView";
import { FlowIndexRail } from "./reader/IndexRail";
import { useWordHighlight } from "./reader/useWordHighlight";
import { isControlTarget } from "./reader/utils";
import { FocusSlotsContext } from "./reader/focusSlots";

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

function ReaderToolbar({ onOpenPanel }: { onOpenPanel: () => void }) {
  const {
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
  const readingNav = useReadingNav();
  const tSettings = useTranslations("settings");
  const tNav = useTranslations("nav");

  if (focusMode) {
    return (
      <div className="absolute top-2 end-2 z-10">
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          aria-pressed
          title={tSettings("exitFocus")}
          aria-label={tSettings("exitFocus")}
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
        >
          <Minimize2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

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
      <button
        type="button"
        onClick={() => setShowIndexPanel(!showIndexPanel)}
        aria-pressed={showIndexPanel}
        title={`${showIndexPanel ? tNav("hideIndex") : tNav("showIndex")} ([)`}
        className={cn(
          "hidden lg:inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-english transition-colors duration-150",
          showIndexPanel ? "text-ink-2 hover:text-ink hover:bg-ink/5" : "text-ink-3 hover:text-ink hover:bg-ink/5"
        )}
      >
        {showIndexPanel ? (
          <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <PanelLeftOpen className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        {tNav("index")}
      </button>

      <div
        role="radiogroup"
        aria-label={tSettings("layout")}
        className="mx-auto md:mx-0 inline-flex items-center gap-0.5"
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
                active ? "bg-accent-soft text-accent font-medium" : "text-ink-3 hover:text-ink"
              )}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tSettings(mode)}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1">
        {readingMode !== "line" && (
          <button
            type="button"
            onClick={() => setShowTajweed(!showTajweed)}
            aria-pressed={showTajweed}
            title={tSettings("tajweed")}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 px-2 md:px-2.5 rounded-lg text-xs font-english transition-colors duration-150",
              showTajweed ? "bg-accent-soft text-accent" : "text-ink-2 hover:text-ink hover:bg-ink/5"
            )}
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{tSettings("tajweedShort")}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenPanel}
          className="hidden md:inline-flex xl:hidden h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-english text-ink-2 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
        >
          <Languages className="w-3.5 h-3.5" aria-hidden="true" />
          {tSettings("translation")}
        </button>
        <button
          type="button"
          onClick={() => setShowTranslationPanel(!showTranslationPanel)}
          aria-pressed={showTranslationPanel}
          title={`${showTranslationPanel ? tNav("hideTranslation") : tNav("showTranslation")} (])`}
          className={cn(
            "hidden xl:inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-english transition-colors duration-150",
            showTranslationPanel ? "text-ink-2 hover:text-ink hover:bg-ink/5" : "text-ink-3 hover:text-ink hover:bg-ink/5"
          )}
        >
          {showTranslationPanel ? (
            <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {tSettings("translation")}
        </button>
        <button
          type="button"
          onClick={() => setFocusMode(!focusMode)}
          aria-pressed={focusMode}
          title={focusMode ? tSettings("exitFocus") : tSettings("focus")}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 px-2 md:px-2.5 rounded-lg text-xs font-english transition-colors duration-150",
            focusMode ? "bg-ink/10 text-ink" : "text-ink-2 hover:text-ink hover:bg-ink/5"
          )}
        >
          {focusMode ? (
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden md:inline">{focusMode ? tSettings("exitFocus") : tSettings("focus")}</span>
        </button>
      </div>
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
  const { showTranslation, setShowTranslation } = useSettings();
  const { activeVerseKey, playSurah } = useAudio();
  const t = useTranslations("surah");
  const tSettings = useTranslations("settings");

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className={cn("h-12 px-3 flex-shrink-0 flex items-center justify-between gap-2", inSheet && "pe-12")}>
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
        {showTranslation ? (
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
        ) : (
          <div className="p-4 space-y-3">
            <p className="text-[13px] text-ink-3 font-english text-pretty">{tSettings("translationOff")}</p>
            <ToggleRow
              title={tSettings("showTranslation")}
              hint={translation.label}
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
  const {
    fontSize,
    readingMode,
    focusMode,
    setFocusMode,
    showIndexPanel,
    setShowIndexPanel,
    showTranslationPanel,
    setShowTranslationPanel,
  } = useSettings();

  // [ and ] toggle the index and translation columns (desktop, outside focus mode).
  useEffect(() => {
    if (focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isControlTarget(e.target)) return;
      if (e.key === "[") setShowIndexPanel(!showIndexPanel);
      else if (e.key === "]") setShowTranslationPanel(!showTranslationPanel);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode, showIndexPanel, showTranslationPanel, setShowIndexPanel, setShowTranslationPanel]);
  const locale = useLocale();

  // Focus mode on wide screens: side columns for the key, page info and player.
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    setWide(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setWide(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const sideColumns = focusMode && wide && readingMode !== "line";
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
          : cn("top-14 bottom-16 md:bottom-0", PANEL_COLUMNS[`${showIndexPanel ? 1 : 0}${showTranslationPanel ? 1 : 0}`])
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

      <section dir={sideColumns ? localeDir : undefined} className="relative min-h-0 min-w-0 flex flex-col gap-2">
        <ReaderToolbar onOpenPanel={() => setPanelOpen(true)} />
        <div className="flex-1 min-h-0 relative overflow-hidden">{readingArea}</div>
        {!sideColumns && <AudioPlayer docked minimal={focusMode} />}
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
