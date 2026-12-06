"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

interface JuzCardProps {
  juzNumber: number;
  versesCount: number;
  surahRange: string;
  firstSurahId: number;
  firstVerse: number;
}

export default function JuzCard({
  juzNumber,
  versesCount,
  surahRange,
  firstSurahId,
  firstVerse,
}: JuzCardProps) {
  const t = useTranslations("browser");

  return (
    <Link
      href={`/${firstSurahId}?verse=${firstVerse}`}
      className="flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-150 hover:bg-ink/[0.04] md:py-2.5"
    >
      <span className="w-7 shrink-0 text-xs tabular-nums text-ink-3 font-english">
        {juzNumber}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] leading-snug text-ink font-english">
          {t("juzNumber", { number: juzNumber })}
        </p>
        <p
          dir="ltr"
          className="mt-0.5 truncate text-xs text-ink-3 font-english rtl:text-right"
        >
          {surahRange}
        </p>
      </div>
      <span className="shrink-0 text-xs tabular-nums text-ink-3 font-english">
        {t("verses", { count: versesCount })}
      </span>
    </Link>
  );
}
