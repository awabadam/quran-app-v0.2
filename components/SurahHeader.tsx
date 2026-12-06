"use client";

import { ArrowLeft, ArrowRight, Loader2, Pause, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import ReadingProgressBar from "./ReadingProgressBar";
import { useAudio } from "@/context/AudioContext";
import { useSettings } from "@/context/SettingsContext";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { surahs } from "@/lib/surahs";
import { cn } from "@/lib/utils";

export interface SurahMeta {
  id: number;
  nameArabic: string;
  nameEnglish: string;
  /** Translated meaning of the name, e.g. "The Opener". Omitted in Arabic. */
  meaning?: string;
  versesCount: number;
  revelationPlace: string;
}

function Dot() {
  return (
    <span className="text-ink-4" aria-hidden="true">
      ·
    </span>
  );
}

/**
 * The quiet top of a reading column: the surah name in the Quran font, one
 * secondary line of facts, and a listen control. Used by every reading mode.
 */
export function SurahIntro({ meta, className }: { meta: SurahMeta; className?: string }) {
  const t = useTranslations("surah");
  const tAudio = useTranslations("audio");
  const { surahId, isPlaying, isLoading, playSurah } = useAudio();

  const isThisSurahActive = surahId === meta.id;
  const isThisPlaying = isThisSurahActive && isPlaying;
  const isThisLoading = isThisSurahActive && isLoading;

  return (
    <header className={cn("flex flex-col items-center text-center", className)}>
      <h1
        lang="ar"
        dir="rtl"
        className="font-Scheherazade_New text-[2.25rem] sm:text-[2.75rem] leading-[1.35] text-ink text-balance"
      >
        {t("surahPrefix")} {meta.nameArabic}
      </h1>
      <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[13px] text-ink-3 font-english">
        <bdi>{meta.nameEnglish}</bdi>
        {meta.meaning && (
          <>
            <Dot />
            <bdi>{meta.meaning}</bdi>
          </>
        )}
        <Dot />
        <span>{meta.revelationPlace === "makkah" ? t("meccan") : t("medinan")}</span>
        <Dot />
        <span className="tabular-nums">
          {meta.versesCount} {t("ayahs")}
        </span>
      </p>
      <Button
        size="sm"
        variant="ghost"
        className="mt-3"
        onClick={() => playSurah(meta.id)}
        disabled={isThisLoading}
      >
        {isThisLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
        ) : isThisPlaying ? (
          <Pause className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current" />
        )}
        <span>{isThisPlaying ? tAudio("pause") : tAudio("listen")}</span>
      </Button>
    </header>
  );
}

/**
 * Previous / next surah, closing the reading column.
 * `standalone` renders it only in line mode (flow and spread draw their own).
 */
export function SurahFooterNav({
  surahId,
  className,
  standalone = false,
}: {
  surahId: number;
  className?: string;
  standalone?: boolean;
}) {
  const t = useTranslations("surah");
  const locale = useLocale();
  const { readingMode } = useSettings();
  if (standalone && readingMode !== "line") return null;

  const prev = surahs.find((s) => s.id === surahId - 1);
  const next = surahs.find((s) => s.id === surahId + 1);
  const isArabic = locale === "ar";

  const name = (s: (typeof surahs)[number]) =>
    isArabic ? (
      <span lang="ar" className="font-Scheherazade_New text-lg leading-normal">
        {s.arabic}
      </span>
    ) : (
      <bdi>{s.name}</bdi>
    );

  const linkClass =
    "group flex min-w-0 flex-col gap-1 rounded-lg px-3 py-2.5 transition-colors duration-150 hover:bg-ink/5";

  return (
    <nav
      className={cn(
        "grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-line pt-6 font-english",
        className
      )}
    >
      {prev ? (
        <Link href={`/${prev.id}`} className={cn(linkClass, "items-start -ms-3")}>
          <span className="flex items-center gap-1.5 text-xs text-ink-3">
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
            {t("previous")}
          </span>
          <span className={cn("max-w-full text-sm text-ink-2 group-hover:text-ink transition-colors duration-150", !isArabic && "truncate")}>
            {name(prev)}
          </span>
        </Link>
      ) : (
        <span />
      )}

      <Link
        href="/"
        className="rounded-lg px-2 py-1 text-xs text-ink-3 hover:text-ink transition-colors duration-150"
      >
        {t("allSurahs")}
      </Link>

      {next ? (
        <Link href={`/${next.id}`} className={cn(linkClass, "items-end text-end -me-3")}>
          <span className="flex items-center gap-1.5 text-xs text-ink-3">
            {t("next")}
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
          </span>
          <span className={cn("max-w-full text-sm text-ink-2 group-hover:text-ink transition-colors duration-150", !isArabic && "truncate")}>
            {name(next)}
          </span>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

/**
 * Page-level header. Flow and spread modes are full-screen readers that draw
 * their own intro, so this renders the intro only in line mode.
 */
export default function SurahHeader({ meta, className }: { meta: SurahMeta; className?: string }) {
  const { readingMode } = useSettings();

  return (
    <>
      <ReadingProgressBar />
      {readingMode === "line" && <SurahIntro meta={meta} className={cn("pt-20", className)} />}
    </>
  );
}
