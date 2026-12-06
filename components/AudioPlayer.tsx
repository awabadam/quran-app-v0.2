"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Play, Pause, SkipBack, SkipForward, Loader2, X, MoreHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useAudio, useAudioTime, type RepeatMode } from "@/context/AudioContext";
import { useSettings } from "@/context/SettingsContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { RECITERS, reciterLabel } from "@/lib/reciters";
import { surahs } from "@/lib/surahs";
import { Link, usePathname } from "@/i18n/navigation";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SPEEDS = [0.75, 1, 1.25, 1.5];

// next-intl's usePathname strips the locale prefix: "/1", not "/en/1"
const READER_ROUTE = /^\/\d+$/;

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function getSurahIdFromPathname(pathname: string): number | null {
  const match = pathname.match(READER_ROUTE);
  if (!match) return null;
  const num = Number(pathname.slice(1));
  return num >= 1 && num <= 114 ? num : null;
}

function ReciterSelect({ triggerClassName }: { triggerClassName: string }) {
  const { reciterId, setReciterId } = useAudio();
  const t = useTranslations("audio");
  const isArabicLocale = useLocale() === "ar";
  return (
    <Select value={String(reciterId)} onValueChange={(v) => setReciterId(Number(v))}>
      <SelectTrigger className={triggerClassName} aria-label={t("reciter")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent side="top" align="end">
        {RECITERS.map((reciter) => (
          <SelectItem key={reciter.id} value={String(reciter.id)}>
            {reciterLabel(reciter, isArabicLocale)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface SegmentOption<T> {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
}

/** Compact single-choice row (radiogroup with roving focus; arrows follow reading direction). */
function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const labelId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = Math.max(0, options.findIndex((o) => o.value === value));

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    let step = 0;
    if (e.key === "ArrowDown") step = 1;
    else if (e.key === "ArrowUp") step = -1;
    else if (e.key === "ArrowRight") step = rtl ? -1 : 1;
    else if (e.key === "ArrowLeft") step = rtl ? 1 : -1;
    else return;
    e.preventDefault();
    const next = (selected + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div>
      <p id={labelId} className="mb-1.5 text-[11px] text-ink-3">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="grid gap-0.5 rounded-lg bg-ink/[0.04] p-0.5"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((opt, i) => {
          const checked = i === selected;
          return (
            <button
              key={String(opt.value)}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={opt.ariaLabel}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(opt.value)}
              onKeyDown={onKeyDown}
              className={cn(
                "h-7 rounded-md text-[12px] tabular-nums transition-colors duration-150",
                checked ? "bg-accent-soft text-accent" : "text-ink-2 hover:text-ink"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface AudioPlayerProps {
  /**
   * docked: rendered in normal flow inside the surah reader shell — always
   * visible, full width of its parent, no close button. Otherwise the global
   * floating bar, shown once a recitation is loaded (never on reader routes,
   * which render their own docked player).
   */
  docked?: boolean;
  /** Focus mode: a small pill (prev / play / next, verse, hairline progress). */
  minimal?: boolean;
}

/* Time-driven pieces subscribe to the playback-time store on their own, so the
   rest of the player does not re-render on every timeupdate. */
function SeekBar({
  seekTo,
  label,
  durationClassName,
}: {
  seekTo: (seconds: number) => void;
  label: string;
  durationClassName: string;
}) {
  const { currentTime, duration } = useAudioTime();
  return (
    <div className="flex-1 min-w-0 flex items-center gap-2 ps-1.5 pe-1">
      <Slider
        min={0}
        max={duration > 0 ? duration : 100}
        step={0.5}
        value={[currentTime]}
        onValueChange={([val]) => seekTo(val)}
        dir="ltr"
        aria-label={label}
        className="flex-1 min-w-0"
      />
      <span className="shrink-0 text-[11px] text-ink-3 font-english tabular-nums">
        {formatTime(currentTime)}
        <span className={durationClassName}>
          {" / "}
          {formatTime(duration)}
        </span>
      </span>
    </div>
  );
}

function HairlineProgress({ label }: { label: string }) {
  const { currentTime, duration } = useAudioTime();
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      className="absolute inset-x-0 bottom-0 h-px bg-line"
    >
      <span className="block h-full bg-accent" style={{ width: `${progress}%` }} />
    </span>
  );
}

export default function AudioPlayer({ docked = false, minimal = false }: AudioPlayerProps) {
  const {
    surahId,
    isPlaying,
    isLoading,
    error,
    playbackRate,
    setPlaybackRate,
    repeatMode,
    setRepeatMode,
    activeVerseKey,
    playSurah,
    togglePlay,
    seekTo,
    nextVerse,
    prevVerse,
    closePlayer,
  } = useAudio();

  const { lastRead } = useReadingProgress();
  const pathname = usePathname();
  const t = useTranslations("audio");
  const tSettings = useTranslations("settings");
  const { autoScroll, setAutoScroll } = useSettings();
  const autoScrollId = useId();
  // Speed and reciter join the overflow menu when the bar hides them. The menu is
  // portaled out of the bar's @container, so read the bar's own CSS verdict on open.
  const speedButtonRef = useRef<HTMLButtonElement>(null);
  const [menuNarrow, setMenuNarrow] = useState(false);
  const locale = useLocale();
  const isArabicLocale = locale === "ar";

  const isReaderRoute = READER_ROUTE.test(pathname);
  const routeSurahId = getSurahIdFromPathname(pathname);
  const displaySurahId = surahId ?? routeSurahId ?? lastRead?.surahId ?? 1;
  const surah = surahs.find((s) => s.id === displaySurahId) ?? surahs[0];
  const isLoaded = surahId !== null;

  // Floating bar: only once a recitation has started, and never on the reader.
  const floatingVisible = !docked && isLoaded && !isReaderRoute;

  // Fixed-height layouts can stop above the floating bar via this variable.
  useEffect(() => {
    if (docked) return;
    const root = document.documentElement;
    root.style.setProperty("--player-h", floatingVisible ? "4.5rem" : "0px");
    return () => {
      root.style.removeProperty("--player-h");
    };
  }, [docked, floatingVisible]);

  const handlePlayPause = () => {
    if (isLoaded) {
      togglePlay();
    } else {
      playSurah(displaySurahId);
    }
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackRate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setPlaybackRate(next);
  };

  const surahHref = activeVerseKey
    ? `/${displaySurahId}?verse=${activeVerseKey.split(":")[1]}`
    : `/${displaySurahId}`;

  // Docked sits in a rectangular bar (rounded-lg buttons); floating is a pill.
  const ghostShape = docked ? "rounded-lg" : "rounded-full";

  // Docked hides secondary controls by the bar's own width (container
  // queries), since the reader's side panels squeeze it independently of the
  // viewport. Floating keeps viewport breakpoints.
  const showDuration = docked ? "hidden @sm:inline" : "hidden sm:inline";
  const showSurahLink = docked ? "hidden @md:block" : "hidden sm:block";
  const showReciter = docked ? "hidden @lg:flex" : "hidden md:flex";
  const showSpeed = docked ? "hidden @lg:block" : "hidden md:block";

  const repeatOptions: SegmentOption<RepeatMode>[] = [
    { value: "off", label: t("repeatOff") },
    { value: "1", label: <span className="font-english">1×</span>, ariaLabel: t("repeatOnce") },
    { value: "3", label: <span className="font-english">3×</span>, ariaLabel: t("repeatThrice") },
    { value: "inf", label: <span className="font-english">∞</span>, ariaLabel: t("repeatForever") },
  ];
  const speedOptions: SegmentOption<number>[] = SPEEDS.map((rate) => ({
    value: rate,
    label: <span className="font-english">{rate}×</span>,
  }));

  const errorBubble = error ? (
    <p
      role="status"
      className={cn(
        "w-fit max-w-full truncate rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] text-red-500 font-english shadow-pop",
        docked
          ? "absolute bottom-full inset-x-0 z-10 mx-auto mb-1.5"
          : "mx-auto mb-1.5"
      )}
    >
      {t(error)}
    </p>
  ) : null;

  const controls = (
    <>
      {/* Transport + seek: media controls keep LTR order in every locale */}
      <div dir="ltr" className="flex flex-1 min-w-0 items-center gap-1">
        <Button
          size="icon"
          variant="ghost"
          onClick={prevVerse}
          className={cn("h-8 w-8 shrink-0", ghostShape)}
          aria-label={t("previousVerse")}
        >
          <SkipBack className="w-3.5 h-3.5" />
        </Button>
        <Button
          size="icon"
          variant="primary"
          onClick={handlePlayPause}
          disabled={isLoading}
          className="h-9 w-9 rounded-full shrink-0"
          aria-label={isPlaying ? t("pause") : t("listen")}
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current translate-x-px" />
          )}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={nextVerse}
          className={cn("h-8 w-8 shrink-0", ghostShape)}
          aria-label={t("nextVerse")}
        >
          <SkipForward className="w-3.5 h-3.5" />
        </Button>

        <SeekBar seekTo={seekTo} label={t("seek")} durationClassName={showDuration} />
      </div>

      <Link
        href={surahHref}
        className={cn(
          showSurahLink,
          "min-w-0 max-w-[8rem] shrink px-1.5 rounded-md text-xs text-ink-2 hover:text-ink transition-colors duration-150 truncate"
        )}
      >
        {isArabicLocale ? (
          <span lang="ar" dir="rtl" className="font-Scheherazade_New text-sm">{surah.arabic}</span>
        ) : (
          <bdi className="font-english">{surah.name}</bdi>
        )}
      </Link>

      <ReciterSelect
        triggerClassName={cn(
          showReciter,
          "h-8 w-[8rem] shrink-0 px-2.5 text-[11px] text-ink-2 border-transparent bg-transparent hover:bg-ink/5 hover:border-transparent",
          ghostShape
        )}
      />

      <button
        ref={speedButtonRef}
        type="button"
        onClick={cycleSpeed}
        className={cn(
          showSpeed,
          "h-8 min-w-9 px-1.5 text-[11px] tabular-nums text-ink-3 hover:text-ink hover:bg-ink/5 font-english shrink-0 transition-colors duration-150",
          ghostShape
        )}
        title={t("speed")}
        aria-label={t("speedLabel", { rate: String(playbackRate) })}
      >
        {playbackRate}x
      </button>

      <Popover
        onOpenChange={(open) => {
          if (open) setMenuNarrow(speedButtonRef.current?.offsetWidth === 0);
        }}
      >
        <PopoverTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className={cn("relative h-8 w-8 shrink-0 text-ink-3 hover:text-ink", ghostShape)}
            aria-label={t("more")}
            title={t("more")}
          >
            <MoreHorizontal className="w-4 h-4" />
            {repeatMode !== "off" && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 end-1.5 size-1.5 rounded-full bg-accent"
              />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="end"
          className="w-56 space-y-3.5 border-0 p-3 font-english"
        >
          <Segmented
            label={t("repeat")}
            options={repeatOptions}
            value={repeatMode}
            onChange={setRepeatMode}
          />
          {menuNarrow && (
            <Segmented
              label={t("speed")}
              options={speedOptions}
              value={playbackRate}
              onChange={setPlaybackRate}
            />
          )}
          {menuNarrow && (
            <div>
              <p className="mb-1.5 text-[11px] text-ink-3">{t("reciter")}</p>
              <ReciterSelect triggerClassName="h-8 w-full rounded-lg px-2.5 text-[12px] text-ink-2 border-transparent bg-ink/[0.04] hover:border-transparent hover:bg-ink/[0.06]" />
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={autoScrollId} className="text-[12px] text-ink-2">
              {tSettings("autoScroll")}
            </label>
            <Switch id={autoScrollId} checked={autoScroll} onCheckedChange={setAutoScroll} />
          </div>
        </PopoverContent>
      </Popover>
    </>
  );

  if (docked && minimal) {
    return (
      <div role="region" aria-label={t("listen")} className="relative flex justify-center">
        {errorBubble}
        <div
          dir="ltr"
          className="relative inline-flex items-center gap-0.5 h-10 ps-1 pe-3 overflow-hidden"
        >
          <Button
            size="icon"
            variant="ghost"
            onClick={prevVerse}
            className="h-8 w-8 rounded-full shrink-0 text-ink-3"
            aria-label={t("previousVerse")}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={handlePlayPause}
            disabled={isLoading}
            className="h-8 w-8 rounded-full shrink-0 text-accent hover:text-accent hover:bg-accent-soft"
            aria-label={isPlaying ? t("pause") : t("listen")}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current translate-x-px" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={nextVerse}
            className="h-8 w-8 rounded-full shrink-0 text-ink-3"
            aria-label={t("nextVerse")}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </Button>
          <span className="ms-1 text-[11px] text-ink-3 font-english tabular-nums">
            {activeVerseKey ?? surah.name}
          </span>
          <HairlineProgress label={t("seek")} />
        </div>
      </div>
    );
  }

  if (docked) {
    return (
      <div role="region" aria-label={t("listen")} className="@container relative w-full">
        {errorBubble}
        <div className="h-13 flex items-center gap-1 rounded-xl bg-surface px-2">
          {controls}
        </div>
      </div>
    );
  }

  // The reader renders its own docked player.
  if (isReaderRoute) return null;

  return (
    <>
      {/* In-flow spacer so the end of every page can scroll clear of the bar */}
      {floatingVisible && <div aria-hidden="true" className="h-16 md:h-20 shrink-0" />}

      {floatingVisible && (
          <div
            role="region"
            aria-label={t("listen")}
            className="player-in fixed inset-x-0 z-40 px-3 pointer-events-none bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4"
          >
            <div className="pointer-events-auto mx-auto max-w-2xl">
              {errorBubble}
              <div className="h-12 flex items-center gap-1 rounded-full bg-surface ps-1.5 pe-1.5 shadow-pop">
                {controls}
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={closePlayer}
                  className="h-8 w-8 rounded-full shrink-0"
                  aria-label={t("close")}
                  title={t("close")}
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
      )}
    </>
  );
}
