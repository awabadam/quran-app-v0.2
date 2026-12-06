"use client";
import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAudio } from "@/context/AudioContext";
import { Button } from "@/components/ui/button";
import ShareMenu from "@/components/ShareMenu";
import AyahMarker from "@/components/AyahMarker";
import { renderVerseImage } from "@/lib/shareImage";
import { surahs } from "@/lib/surahs";

interface DailyVerse {
  text_uthmani: string;
  verse_key: string;
  chapter_id: number;
  translations?: { text: string }[];
}

interface HeroProps {
  dailyVerse?: DailyVerse;
  surahName?: string;
}

export default function Hero({ dailyVerse, surahName }: HeroProps) {
  const t = useTranslations("hero");
  const tAudio = useTranslations("audio");
  const tVerse = useTranslations("continueReading");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const { playSurah } = useAudio();
  const cleanTranslation =
    dailyVerse?.translations?.[0]?.text?.replace(/<[^>]*>/g, "") || "";

  const generateShareImage = useCallback(
    () =>
      renderVerseImage({
        arabic: dailyVerse!.text_uthmani,
        translation: dailyVerse!.translations?.[0]?.text,
        reference: dailyVerse!.verse_key,
        surahName: surahName || "",
        arabicName: surahs.find((s) => s.id === dailyVerse!.chapter_id)?.arabic || "",
        label: t("verseOfTheDay"),
        appName: tNav("appName"),
        locale,
      }),
    [dailyVerse, surahName, t, tNav, locale]
  );

  const shareBody = dailyVerse
    ? `${dailyVerse.text_uthmani}\n\n\u201C${cleanTranslation}\u201D\n\n\u2014 ${surahName} ${dailyVerse.verse_key}`
    : "";

  if (!dailyVerse) return null;

  const verseNumber = Number(dailyVerse.verse_key.split(":")[1]);
  const verseHref = `/${dailyVerse.chapter_id}?verse=${verseNumber}`;

  return (
    <article className="flex h-full flex-col gap-7 md:gap-8 md:rounded-2xl md:border md:border-line md:p-10">
      <Link href={verseHref} className="block rounded-lg">
        <p
          lang="ar"
          dir="rtl"
          className="font-Scheherazade_New text-start text-[1.6rem] leading-[2.05] text-ink md:text-[2.1rem] md:leading-[2.15]"
        >
          {dailyVerse.text_uthmani}{" "}
          <AyahMarker
            number={verseNumber}
            label={tVerse("verse", { number: verseNumber })}
            className="text-[0.9em]"
          />
        </p>
      </Link>

      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-ink-3 font-english">
          <bdi>{surahName}</bdi>
          <span className="mx-2 text-ink-4" aria-hidden="true">·</span>
          <bdi className="tabular-nums">{dailyVerse.verse_key}</bdi>
          <span className="mx-2 text-ink-4" aria-hidden="true">·</span>
          {t("verseOfTheDay")}
        </p>
        {cleanTranslation && (
          <p
            dir="auto"
            className="max-w-[65ch] text-start text-[15px] leading-relaxed text-ink-2 text-pretty font-english line-clamp-4 md:line-clamp-none"
          >
            {cleanTranslation}
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="primary"
          onClick={() => playSurah(dailyVerse.chapter_id, dailyVerse.verse_key)}
        >
          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          <span>{tAudio("listen")}</span>
        </Button>
        <ShareMenu
          text={shareBody}
          title={t("verseOfTheDay")}
          makeImage={generateShareImage}
          filename="verse-of-the-day.png"
        />
      </div>
    </article>
  );
}
