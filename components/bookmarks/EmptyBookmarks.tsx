"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import AyahMarker from "@/components/AyahMarker";
import { useReadingProgress } from "@/context/ReadingProgressContext";

/** No bookmarks yet: show the mark to tap, say where it is, and offer the way back in. */
export default function EmptyBookmarks() {
  const t = useTranslations("bookmarks");
  const { lastRead } = useReadingProgress();
  const locale = useLocale();

  const href = lastRead ? `/${lastRead.surahId}?verse=${lastRead.verseNumber}` : "/1";

  return (
    <div className="flex flex-col items-center text-center pt-10 md:pt-16">
      {/* A verse as it appears in the reader, its end mark the thing to tap. */}
      <p lang="ar" dir="rtl" aria-hidden="true" className="font-Scheherazade_New text-arabic-xl text-ink-3">
        ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ{" "}
        <span className="inline-block rounded-full bg-accent-soft px-1.5">
          <AyahMarker number={2} />
        </span>
      </p>

      <h2 className="mt-8 text-[15px] font-english font-medium text-ink">{t("noBookmarks")}</h2>
      <p className="mt-2 max-w-sm text-sm font-english text-ink-3 text-pretty leading-relaxed">
        {t("emptyHowTo")} {t("emptyHowToPhone")}
      </p>

      <Link
        href={href}
        className="mt-8 h-11 inline-flex items-center gap-2 px-5 rounded-full bg-accent text-on-accent
          text-sm font-english font-medium transition-opacity hover:opacity-90"
      >
        {lastRead ? t("continueReading") : t("startReading")}
        {lastRead && (
          <span className="opacity-75 font-normal">
            <bdi>{locale === "ar" ? lastRead.surahArabic : lastRead.surahName}</bdi> <span dir="ltr" className="tabular-nums">{lastRead.surahId}:{lastRead.verseNumber}</span>
          </span>
        )}
      </Link>
    </div>
  );
}
