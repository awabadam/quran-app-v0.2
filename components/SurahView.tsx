"use client";
import { useEffect, useState, useMemo, useCallback } from "react";
import { useSettings, type ReadingMode } from "@/context/SettingsContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { useAudio } from "@/context/AudioContext";
import { surahs } from "@/lib/surahs";
import { useTranslations } from "next-intl";
import { BookOpen, FileText, List, Rows3, Languages, Maximize2, Minimize2 } from "lucide-react";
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
  const { readingMode, setReadingMode, focusMode, setFocusMode } = useSettings();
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
      <span className={cn("hidden", !focusMode && "lg:block")} />
      {focusMode && <span className="hidden lg:block w-[7.5rem]" />}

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

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onOpenPanel}
          className={cn(
            "h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-english text-ink-2 hover:text-ink hover:bg-ink/5 transition-colors duration-150",
            focusMode ? "hidden md:inline-flex" : "hidden md:inline-flex xl:hidden"
          )}
        >
          <Languages className="w-3.5 h-3.5" aria-hidden="true" />
          {tSettings("translation")}
        </button>
        <button
          type="button"
          onClick={() => setFocusMode(!focusMode)}
          aria-pressed={focusMode}
          title={focusMode ? tSettings("exitFocus") : tSettings("focus")}
          className={cn(
            "hidden lg:inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-english transition-colors duration-150",
            focusMode ? "bg-ink/10 text-ink" : "text-ink-2 hover:text-ink hover:bg-ink/5"
          )}
        >
          {focusMode ? (
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {focusMode ? tSettings("exitFocus") : tSettings("focus")}
        </button>
      </div>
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
  const { fontSize, readingMode, focusMode, setFocusMode } = useSettings();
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
    <div
      className={cn(
        "fixed inset-x-0 top-14 bottom-16 md:bottom-0 z-20 bg-bg grid grid-cols-1 gap-2 lg:gap-3 p-2 lg:p-3",
        // Focus mode: only the page, toolbar and player; the panels step aside.
        focusMode
          ? "lg:grid-cols-[minmax(0,1fr)] lg:px-[max(0.75rem,calc((100vw-64rem)/2))]"
          : "lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_19rem]"
      )}
    >
      {!focusMode && (
        <div className="hidden lg:block min-h-0">
          <FlowIndexRail activeSurahId={surahIdNum} />
        </div>
      )}

      <section className="min-h-0 min-w-0 flex flex-col gap-2">
        <ReaderToolbar onOpenPanel={() => setPanelOpen(true)} />
        <div className="flex-1 min-h-0 relative overflow-hidden">{readingArea}</div>
        <AudioPlayer docked />
      </section>

      {!focusMode && (
        <aside className="hidden xl:flex min-h-0 flex-col rounded-2xl bg-surface border border-line overflow-hidden">
          {panel}
        </aside>
      )}

      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="bottom" className={cn("h-[75dvh] p-0", !focusMode && "xl:hidden")}>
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
