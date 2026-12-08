"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

interface ChapterCardProps {
  id: number;
  arName: string;
  enName: string;
  verses: number;
  place: string;
  /** Verse the reader last reached in this surah, if it is the one they're reading. */
  readingVerse?: number;
}

export default function ChapterCard({
  id,
  arName,
  enName,
  verses,
  place,
  readingVerse,
}: ChapterCardProps) {
  const t = useTranslations("surah");
  const tHome = useTranslations("home");
  const isArabic = useLocale() === "ar";
  const meta = (
    <>
      {place === "makkah" ? t("meccan") : t("medinan")}
      <span className="mx-1.5 text-ink-4" aria-hidden="true">·</span>
      <span className="tabular-nums">{verses}</span> {t("ayahs")}
    </>
  );

  return (
    // Phones: one line, 48px tall. md+: name over a quiet meta line.
    <Link
      href={readingVerse ? `/${id}?verse=${readingVerse}` : `/${id}`}
      className="group flex min-h-12 items-center gap-3 rounded-lg px-3 py-1.5 transition-colors duration-150 hover:bg-ink/[0.04] md:py-2.5"
    >
      <span className="w-7 shrink-0 text-xs tabular-nums text-ink-3 font-english">
        {id}
      </span>
      <div className="min-w-0 flex-1">
        {/* Arabic pages: the Arabic name on the end already names the surah, so the
            transliteration gives way to the facts line. */}
        {isArabic ? (
          <p className="truncate text-[13px] leading-snug text-ink-3 font-english">{meta}</p>
        ) : (
          <>
            <p
              dir="ltr"
              className="truncate text-[15px] leading-snug text-ink font-english rtl:text-right"
            >
              {enName}
            </p>
            <p className="mt-0.5 hidden truncate text-xs text-ink-3 font-english md:block">{meta}</p>
          </>
        )}
      </div>
      {readingVerse !== undefined && (
        <span
          className="shrink-0 text-xs tabular-nums text-accent font-english"
          title={tHome("rowProgress", { verse: readingVerse, total: verses })}
        >
          <span aria-hidden="true">{readingVerse}/{verses}</span>
          <span className="sr-only">{tHome("rowProgress", { verse: readingVerse, total: verses })}</span>
        </span>
      )}
      <span
        lang="ar"
        dir="rtl"
        className="shrink-0 font-Scheherazade_New text-[1.35rem] leading-none text-ink-2 group-hover:text-ink transition-colors duration-150"
      >
        {arName}
      </span>
    </Link>
  );
}
