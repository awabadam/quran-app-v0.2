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

/** Drops footnote markers (<sup>1</sup>) with their content, then any other tags. */
function plainTranslation(html?: string) {
  return (html ?? "")
    .replace(/<sup[^>]*>.*?<\/sup>/gi, "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

const quietAction = "border-transparent bg-transparent text-ink-3 hover:border-transparent hover:bg-ink/[0.04] hover:text-ink";

/** Verse of the day: a quiet companion to Continue reading, not a hero card. */
export default function Hero({ dailyVerse, surahName }: HeroProps) {
  const t = useTranslations("hero");
  const tAudio = useTranslations("audio");
  const tVerse = useTranslations("continueReading");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const { playSurah } = useAudio();
  // Arabic readers read the verse itself; the English fallback translation would sit oddly under it.
  const cleanTranslation = locale === "ar" ? "" : plainTranslation(dailyVerse?.translations?.[0]?.text);

  const generateShareImage = useCallback(
    () =>
      renderVerseImage({
        arabic: dailyVerse!.text_uthmani,
        translation: cleanTranslation,
        reference: dailyVerse!.verse_key,
        surahName: surahName || "",
        arabicName: surahs.find((s) => s.id === dailyVerse!.chapter_id)?.arabic || "",
        label: t("verseOfTheDay"),
        appName: tNav("appName"),
        locale,
      }),
    [dailyVerse, cleanTranslation, surahName, t, tNav, locale]
  );

  if (!dailyVerse) return null;

  const shareBody = `${dailyVerse.text_uthmani}${cleanTranslation ? `\n\n“${cleanTranslation}”` : ""}\n\n— ${surahName} ${dailyVerse.verse_key}`;
  const verseNumber = Number(dailyVerse.verse_key.split(":")[1]);
  const verseHref = `/${dailyVerse.chapter_id}?verse=${verseNumber}`;
  // Keep the last word and the verse-end mark together so the mark never wraps alone.
  const verseWords = dailyVerse.text_uthmani.trim().split(/\s+/);
  const lastWord = verseWords.pop();

  return (
    <article className="flex flex-col gap-4 lg:pt-8">
      <h2 className="text-[13px] text-ink-3 font-english">
        {t("verseOfTheDay")}
        <span className="mx-2 text-ink-4" aria-hidden="true">·</span>
        <bdi>{surahName}</bdi>{" "}
        <bdi dir="ltr" className="tabular-nums">{dailyVerse.verse_key}</bdi>
      </h2>

      {/* Phones: a long ayah stays an excerpt (4 lines); the link opens it whole in the reader. */}
      <Link href={verseHref} className="-mx-2 block rounded-lg px-2 transition-colors duration-150 hover:bg-ink/[0.04]">
        <p
          lang="ar"
          dir="rtl"
          className="font-Scheherazade_New text-start text-[1.5rem] leading-[2] text-ink max-md:line-clamp-4 md:text-[1.75rem]"
        >
          {verseWords.join(" ")}{" "}
          <span className="whitespace-nowrap">
            {lastWord}{"\u00A0"}
            <AyahMarker
              number={verseNumber}
              label={tVerse("verse", { number: verseNumber })}
              className="text-[0.9em]"
            />
          </span>
        </p>
      </Link>

      {cleanTranslation && (
        <p
          dir="auto"
          className="max-w-[60ch] text-start text-[15px] leading-relaxed text-ink-2 text-pretty font-english line-clamp-3"
        >
          {cleanTranslation}
        </p>
      )}

      <div className="-ms-3 flex flex-wrap items-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          className="h-10 px-3"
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
          className={`h-10 px-3 ${quietAction}`}
        />
      </div>
    </article>
  );
}
