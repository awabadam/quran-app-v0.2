"use client";

import { Play, Pause, SkipBack, SkipForward, Loader2 } from "lucide-react";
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
  } = useAudio();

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

  return (
    <div
      className="fixed inset-x-0 z-40 px-3 pointer-events-none bottom-[4.25rem] md:bottom-2"
    >
      <div className="pointer-events-auto mx-auto max-w-xl">
        {error && (
          <p className="mb-1 text-center text-[11px] text-red-400 font-english truncate">{error}</p>
        )}
        <div className="h-11 flex items-center gap-1.5 rounded-full border border-white/10 bg-[hsl(240,5%,10%)]/95 px-1.5 shadow-lg shadow-black/40">
          <Button
            size="icon"
            variant="ghost"
            onClick={prevVerse}
            disabled={!isLoaded}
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
            className="h-8 w-8 rounded-full shrink-0"
            aria-label={isPlaying ? t("pause") : t("listen")}
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={nextVerse}
            disabled={!isLoaded}
            className="h-8 w-8 rounded-full shrink-0"
            aria-label={t("nextVerse")}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </Button>

          <div dir="ltr" className="flex-1 min-w-0 flex items-center gap-2 px-1">
            <Slider
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.5}
              value={[currentTime]}
              disabled={!isLoaded}
              onValueChange={([val]) => seekTo(val)}
              aria-label="Seek audio"
              className="flex-1"
            />
            <span className="text-[10px] text-white/45 font-english tabular-nums w-8 shrink-0">
              {formatTime(isLoaded ? currentTime : 0)}
            </span>
          </div>

          <Link href={surahHref} className="hidden sm:block min-w-0 max-w-[7rem]">
            <span className="block text-xs text-white/80 font-english truncate">
              {isArabicLocale ? surah.arabic : surah.name}
            </span>
          </Link>

          <Select value={String(reciterId)} onValueChange={(v) => setReciterId(Number(v))}>
            <SelectTrigger
              className="hidden md:flex h-7 w-[7.5rem] rounded-full px-2.5 text-[11px] text-white/70 border-0 bg-white/[0.04]"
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
            className="h-7 px-2 rounded-full text-[11px] tabular-nums text-white/55 hover:text-white hover:bg-white/[0.06] font-english shrink-0"
            title="Playback speed"
          >
            {playbackRate}x
          </button>
        </div>
      </div>
    </div>
  );
}
