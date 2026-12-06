"use client";

import { Play, Pause, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import ReadingProgressBar from "./ReadingProgressBar";
import { useAudio } from "@/context/AudioContext";
import { Button } from "@/components/ui/button";

interface SurahHeaderProps {
  id: number;
  nameArabic: string;
  nameEnglish: string;
  versesCount: number;
  revelationPlace: string;
}

export default function SurahHeader({
  id,
  nameArabic,
  nameEnglish,
  versesCount,
  revelationPlace,
}: SurahHeaderProps) {
  const t = useTranslations("surah");
  const tAudio = useTranslations("audio");
  const { surahId, isPlaying, isLoading, playSurah } = useAudio();

  const isThisSurahActive = surahId === id;
  const isThisPlaying = isThisSurahActive && isPlaying;
  const isThisLoading = isThisSurahActive && isLoading;

  return (
    <>
      <ReadingProgressBar />

      <div className="pt-20 pb-1">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 dir="rtl" className="font-Scheherazade_New text-[2rem] sm:text-[2.65rem] text-white leading-none">
              {t("surahPrefix")} {nameArabic}
            </h1>
            <p className="text-[13px] text-white/55 font-english mt-3">
              <span className="tabular-nums">{id}</span>
              <span className="mx-2 text-white/20" aria-hidden="true">·</span>
              {nameEnglish}
              <span className="mx-2 text-white/20" aria-hidden="true">·</span>
              <span className="capitalize">
                {revelationPlace === "makkah" ? t("meccan") : t("medinan")}
              </span>
              <span className="mx-2 text-white/20" aria-hidden="true">·</span>
              {versesCount} {t("ayahs")}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-shrink-0 pb-0.5">
            <Button
              size="sm"
              variant={isThisPlaying ? "primary" : "secondary"}
              onClick={() => playSurah(id)}
              disabled={isThisLoading}
            >
              {isThisLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isThisPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>{isThisPlaying ? tAudio("pause") : tAudio("listen")}</span>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
