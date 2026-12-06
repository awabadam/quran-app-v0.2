"use client";

import { useEffect, useState } from "react";
import { Play, Pause, SkipBack, SkipForward, Loader2, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { useAudio } from "@/context/AudioContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { RECITERS } from "@/lib/reciters";
import { surahs } from "@/lib/surahs";
import { Link, usePathname } from "@/i18n/navigation";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SPEEDS = [1, 1.25, 1.5, 0.75];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function getSurahIdFromPathname(pathname: string): number | null {
  const match = pathname.match(/^\/(\d+)$/);
  if (!match) return null;
  const num = Number(match[1]);
  return num >= 1 && num <= 114 ? num : null;
}

export default function AudioPlayer() {
  const {
    surahId,
    reciterId,
    setReciterId,
    isPlaying,
    isLoading,
    error,
    currentTime,
    duration,
    playbackRate,
    setPlaybackRate,
    activeVerseKey,
    playSurah,
    togglePlay,
    seekTo,
    nextVerse,
    prevVerse,
    closePlayer,
  } = useAudio();
  const reduceMotion = useReducedMotion();

  const { lastRead } = useReadingProgress();
  const pathname = usePathname();
  const t = useTranslations("audio");
  const locale = useLocale();
  const isArabicLocale = locale === "ar";

  const routeSurahId = getSurahIdFromPathname(pathname);
  const displaySurahId = surahId ?? routeSurahId ?? lastRead?.surahId ?? 1;
  const surah = surahs.find((s) => s.id === displaySurahId) ?? surahs[0];
  const isLoaded = surahId !== null;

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

  // Always offered on a surah page (ready to play that surah); elsewhere only
  // once a recitation has been started. Closing hides it for that surah.
  const [dismissedSurah, setDismissedSurah] = useState<number | null>(null);
  const visible = isLoaded || (routeSurahId !== null && dismissedSurah !== routeSurahId);
  // Fixed-height readers (Pages/Book) stop above the bar via this variable.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--player-h", visible ? "4.5rem" : "0px");
    return () => {
      root.style.removeProperty("--player-h");
    };
  }, [visible]);

  const handleClose = () => {
    closePlayer();
    setDismissedSurah(routeSurahId);
  };
  const offscreen = reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 };

  return (
    <>
      {/* In-flow spacer so the end of every page can scroll clear of the bar */}
      {visible && <div aria-hidden="true" className="h-16 md:h-20 shrink-0" />}

      <AnimatePresence>
        {visible && (
          <motion.div
            key="audio-player"
            role="region"
            aria-label={t("listen")}
            initial={offscreen}
            animate={{ opacity: 1, y: 0 }}
            exit={offscreen}
            transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
            className="fixed inset-x-0 z-40 px-3 pointer-events-none bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4"
          >
            <div className="pointer-events-auto mx-auto max-w-2xl">
              {error && (
                <p className="mx-auto mb-1.5 w-fit max-w-full truncate rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] text-red-500 font-english shadow-pop">
                  {error}
                </p>
              )}
              <div className="h-12 flex items-center gap-1 rounded-full border border-line bg-surface ps-1.5 pe-1.5 shadow-pop">
                {/* Transport + seek: media controls keep LTR order in every locale */}
                <div dir="ltr" className="flex flex-1 min-w-0 items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={prevVerse}
                    className="h-8 w-8 rounded-full shrink-0"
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
                    className="h-8 w-8 rounded-full shrink-0"
                    aria-label={t("nextVerse")}
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </Button>

                  <div className="flex-1 min-w-0 flex items-center gap-2 ps-1.5 pe-1">
                    <Slider
                      min={0}
                      max={duration > 0 ? duration : 100}
                      step={0.5}
                      value={[currentTime]}
                      onValueChange={([val]) => seekTo(val)}
                      dir="ltr"
                      aria-label="Seek audio"
                      className="flex-1"
                    />
                    <span className="shrink-0 text-[11px] text-ink-3 font-english tabular-nums">
                      {formatTime(currentTime)}
                      <span className="hidden sm:inline">
                        {" / "}
                        {formatTime(duration)}
                      </span>
                    </span>
                  </div>
                </div>

                <Link
                  href={surahHref}
                  className="hidden sm:block min-w-0 max-w-[8rem] px-1.5 rounded-md text-xs text-ink-2 hover:text-ink transition-colors truncate"
                >
                  {isArabicLocale ? (
                    <span lang="ar" className="font-Scheherazade_New text-sm">{surah.arabic}</span>
                  ) : (
                    <bdi className="font-english">{surah.name}</bdi>
                  )}
                </Link>

                <Select value={String(reciterId)} onValueChange={(v) => setReciterId(Number(v))}>
                  <SelectTrigger
                    className="hidden md:flex h-8 w-[8rem] rounded-full px-2.5 text-[11px] text-ink-2 border-transparent bg-transparent hover:bg-ink/5 hover:border-transparent"
                    aria-label={t("reciter")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent side="top" align="end">
                    {RECITERS.map((reciter) => (
                      <SelectItem key={reciter.id} value={String(reciter.id)}>
                        {isArabicLocale ? reciter.arabicName : reciter.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <button
                  type="button"
                  onClick={cycleSpeed}
                  className="h-8 min-w-9 px-1.5 rounded-full text-[11px] tabular-nums text-ink-3 hover:text-ink hover:bg-ink/5 font-english shrink-0 transition-colors duration-150"
                  title="Playback speed"
                  aria-label={`Playback speed ${playbackRate}x`}
                >
                  {playbackRate}x
                </button>

                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleClose}
                  className="h-8 w-8 rounded-full shrink-0"
                  aria-label={t("close")}
                  title={t("close")}
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
