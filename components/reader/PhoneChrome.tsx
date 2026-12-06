"use client";

/**
 * The phone reader, after the printed-mushaf apps (Golden Quran): the page is the screen.
 * A slim head row carries the page's own running head as controls (surah and juz chips
 * that open the index, search, the menu, a bookmark), a slim foot row the position
 * (page and hizb quarter). Everything else (page scrubber, recitation, layout, display,
 * links) sits in one panel that a tap on the page, the menu or the pill brings up.
 */
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  FileText,
  Heart,
  Home,
  Languages,
  LayoutGrid,
  Maximize2,
  Palette,
  Rows3,
  Search,
  Settings2,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useSettings, type ReadingMode } from "@/context/SettingsContext";
import { useBookmarks } from "@/context/BookmarkContext";
import { useAudio } from "@/context/AudioContext";
import { useReadingNav } from "@/components/Navbar";
import AudioPlayer from "@/components/AudioPlayer";
import { ReadingPanelButton, AaGlyph } from "@/components/settings/ReadingPanel";
import { surahs } from "@/lib/surahs";
import { cn } from "@/lib/utils";
import { hizbLabel, readerGoto, useReaderPosition } from "./position";

const chip =
  "h-8 min-w-0 inline-flex items-center gap-1 rounded-full bg-ink/[0.06] ps-3 pe-2 text-ink-2 active:bg-ink/10 transition-colors duration-150";
const iconButton =
  "size-9 inline-flex items-center justify-center rounded-full text-ink-2 active:bg-ink/10 transition-colors duration-150";

export function PhoneReaderHead({
  surahId,
  surahName,
  arabicName,
  verseTextMap,
  menuOpen,
  onMenu,
}: {
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  menuOpen: boolean;
  onMenu: () => void;
}) {
  const nav = useReadingNav();
  const { setIsSearchOpen } = useSettings();
  const { isBookmarked, addBookmark, removeBookmark } = useBookmarks();
  const pos = useReaderPosition();
  const t = useTranslations("nav");
  const tMushaf = useTranslations("mushaf");
  const tBookmarks = useTranslations("bookmarks");
  const locale = useLocale();

  // The surah being read (a page can open with the end of the one before).
  const headSurah = surahs.find((s) => s.id === (surahId ?? pos.surahId));
  const openIndex = (tab: "surahs" | "juz") => {
    nav?.setSideTab(tab);
    nav?.setSideMenuOpen(true);
  };

  // The bookmark is the first verse in view of this surah (a page may open in the one before).
  const [bSurah, bVerse] = (pos.verseKey ?? "").split(":").map(Number);
  const verseNumber = surahId && bSurah === surahId ? bVerse : 1;
  const marked = !!surahId && isBookmarked(surahId, verseNumber);
  const toggleBookmark = () => {
    if (!surahId) return;
    if (marked) removeBookmark(surahId, verseNumber);
    else
      addBookmark({
        surahId,
        verseNumber,
        surahName: surahName ?? "",
        arabicName: arabicName ?? "",
        verseText: verseTextMap?.[`${surahId}:${verseNumber}`] ?? "",
      });
  };
  const bookmarkLabel = marked
    ? tBookmarks("removeVerse", { verse: `${surahId}:${verseNumber}` })
    : tBookmarks("addVerse", { verse: `${surahId}:${verseNumber}` });

  return (
    // Laid out like the printed page's head: surah on the right, juz on the left.
    <div dir="rtl" className="flex-shrink-0 h-12 px-2 grid grid-cols-[1fr_auto_1fr] items-center gap-1">
      <div className="flex justify-start min-w-0">
        <button type="button" onClick={() => openIndex("surahs")} aria-haspopup="dialog" aria-label={t("index")} className={chip}>
          <span lang="ar" className="font-Scheherazade_New text-[15px] leading-none truncate">
            {headSurah ? `سورة ${headSurah.arabic}` : ""}
          </span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 text-ink-3" />
        </button>
      </div>
      <div className="flex items-center">
        <button type="button" onClick={() => setIsSearchOpen(true)} aria-label={t("search")} className={iconButton}>
          <Search className="w-[18px] h-[18px]" />
        </button>
        <button
          type="button"
          onClick={onMenu}
          aria-label={t("menu")}
          aria-expanded={menuOpen}
          className={cn(iconButton, menuOpen && "bg-ink/[0.06] text-ink")}
        >
          <LayoutGrid className="w-[18px] h-[18px]" />
        </button>
      </div>
      <div className="flex items-center justify-end gap-0.5 min-w-0">
        <button type="button" onClick={() => openIndex("juz")} aria-haspopup="dialog" className={chip}>
          <span dir={locale === "ar" ? "rtl" : "ltr"} className="text-[12px] font-english whitespace-nowrap">
            {pos.juz ? tMushaf("juz", { n: pos.juz }) : tMushaf("juz", { n: "–" })}
          </span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 text-ink-3" />
        </button>
        {surahId && (
          <button
            type="button"
            onClick={toggleBookmark}
            aria-pressed={marked}
            aria-label={bookmarkLabel}
            title={bookmarkLabel}
            className={cn(iconButton, marked && "text-accent")}
          >
            <Bookmark className={cn("w-[18px] h-[18px]", marked && "fill-current")} />
          </button>
        )}
      </div>
    </div>
  );
}

/** Page and hizb quarter, e.g. "304 · ¼ Hizb 31". */
function usePositionText() {
  const pos = useReaderPosition();
  const tMushaf = useTranslations("mushaf");
  const h = hizbLabel(pos.hizb, pos.rub);
  return { page: pos.page, hizb: h ? tMushaf(h.key, { n: h.n }) : "" };
}

export function PhoneReaderFoot({
  panelOpen,
  onTogglePanel,
  footRef,
}: {
  panelOpen: boolean;
  onTogglePanel: () => void;
  /** The view's own small controls go here (Book: the colour key). */
  footRef: (el: HTMLElement | null) => void;
}) {
  const { page, hizb } = usePositionText();
  const { isPlaying, activeVerseKey } = useAudio();
  const t = useTranslations("mushaf");
  return (
    <div className="flex-shrink-0 h-12 px-2 flex items-center justify-between gap-2">
      {/* While a recitation is on, its controls stay one tap away. */}
      <div className="min-w-0">{(isPlaying || activeVerseKey) && !panelOpen && <AudioPlayer docked minimal />}</div>
      <div className="flex items-center gap-1 min-w-0">
        <div ref={footRef} className="flex items-center empty:hidden" />
        <button
          type="button"
          onClick={onTogglePanel}
          aria-expanded={panelOpen}
          aria-label={page ? t("page", { n: page }) : undefined}
          className="h-8 inline-flex items-center gap-2 rounded-full bg-ink/[0.06] ps-3 pe-2 text-[12px] font-english tabular-nums text-ink-2 active:bg-ink/10 transition-colors duration-150"
        >
          <span className="text-ink">{page ?? "–"}</span>
          {hizb && <span className="text-ink-3 whitespace-nowrap">{hizb}</span>}
          <ChevronDown className={cn("w-3.5 h-3.5 text-ink-3 transition-transform duration-200", !panelOpen && "rotate-180")} />
        </button>
      </div>
    </div>
  );
}

const MODES: { mode: ReadingMode; Icon: typeof FileText }[] = [
  { mode: "flow", Icon: FileText },
  { mode: "line", Icon: Rows3 },
  { mode: "spread", Icon: BookOpen },
];

/** Everything that isn't reading: scrubber, recitation, layout, display and the app. */
export function PhoneReaderPanel({
  startPage,
  endPage,
  onClose,
}: {
  startPage?: number;
  endPage?: number;
  onClose: () => void;
}) {
  const { readingMode, setReadingMode, showTajweed, setShowTajweed, setFocusMode } = useSettings();
  const nav = useReadingNav();
  const pos = useReaderPosition();
  const t = useTranslations("nav");
  const tSettings = useTranslations("settings");
  const tMushaf = useTranslations("mushaf");
  const [displayOpen, setDisplayOpen] = useState(false);
  // While dragging, the label previews the page; letting go turns to it.
  const [scrub, setScrub] = useState<number | null>(null);
  const multiPage = !!startPage && !!endPage && endPage > startPage;
  const shown = scrub ?? pos.page ?? startPage ?? 1;

  const tile =
    "flex-1 min-w-0 h-14 flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-english transition-colors duration-150";
  const tileIdle = "text-ink-2 active:bg-ink/10";

  return (
    <div
      role="dialog"
      aria-label={t("menu")}
      className="absolute inset-x-2 bottom-12 z-30 rounded-2xl bg-surface shadow-pop p-3 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200 motion-reduce:animate-none"
    >
      {multiPage && (
        <div className="px-1">
          <div className="flex items-baseline justify-between text-[11px] font-english tabular-nums text-ink-3 mb-1.5">
            <span className="text-ink-2">{tMushaf("page", { n: shown })}</span>
            <span dir="ltr">
              {startPage}–{endPage}
            </span>
          </div>
          <input
            type="range"
            dir="rtl"
            min={startPage}
            max={endPage}
            step={1}
            value={shown}
            aria-label={tMushaf("goToPage")}
            onChange={(e) => setScrub(Number(e.target.value))}
            // Turn on release (a drag previews the page in the label above).
            onPointerUp={(e) => {
              readerGoto(Number((e.target as HTMLInputElement).value));
              setScrub(null);
            }}
            onKeyUp={(e) => {
              readerGoto(Number((e.target as HTMLInputElement).value));
              setScrub(null);
            }}
            className="w-full accent-[var(--color-accent)] h-6"
          />
        </div>
      )}

      <AudioPlayer docked />

      <div role="radiogroup" aria-label={tSettings("layout")} className="flex gap-1 rounded-xl bg-ink/[0.04] p-1">
        {MODES.map(({ mode, Icon }) => {
          const active = readingMode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setReadingMode(mode)}
              className={cn(
                "flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-english transition-colors duration-150",
                active ? "bg-accent-soft text-accent font-medium" : "text-ink-2"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {tSettings(mode)}
            </button>
          );
        })}
      </div>

      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            nav?.setReaderPanelOpen(true);
          }}
          className={cn(tile, tileIdle)}
        >
          <Languages className="w-[18px] h-[18px]" />
          {t("translation")}
        </button>
        <button type="button" onClick={() => setDisplayOpen(true)} className={cn(tile, tileIdle)}>
          <AaGlyph className="text-[15px] h-[18px] inline-flex items-center" />
          {tSettings("display")}
        </button>
        {readingMode !== "line" && (
          <button
            type="button"
            aria-pressed={showTajweed}
            onClick={() => setShowTajweed(!showTajweed)}
            className={cn(tile, showTajweed ? "bg-accent-soft text-accent" : tileIdle)}
          >
            <Palette className="w-[18px] h-[18px]" />
            {tSettings("tajweedShort")}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onClose();
            setFocusMode(true);
          }}
          className={cn(tile, tileIdle)}
        >
          <Maximize2 className="w-[18px] h-[18px]" />
          {tSettings("focus")}
        </button>
      </div>

      <nav className="flex items-center justify-between border-t border-line pt-2 -mb-1">
        {[
          { href: "/", label: t("home"), Icon: Home },
          { href: "/bookmarks", label: t("bookmarks"), Icon: Bookmark },
          { href: "/athkar", label: t("athkar"), Icon: Heart },
        ].map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="h-9 px-2 inline-flex items-center gap-1.5 rounded-lg text-[12px] font-english text-ink-3 active:text-ink">
            <Icon className="w-3.5 h-3.5" />
            {label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => {
            onClose();
            nav?.setSettingsOpen(true);
          }}
          className="h-9 px-2 inline-flex items-center gap-1.5 rounded-lg text-[12px] font-english text-ink-3 active:text-ink"
        >
          <Settings2 className="w-3.5 h-3.5" />
          {t("settings")}
        </button>
      </nav>

      <ReadingPanelButton mode={readingMode} variant="sheet" open={displayOpen} onOpenChange={setDisplayOpen} />
    </div>
  );
}
