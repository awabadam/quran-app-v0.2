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
      className="group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl
        bg-white/[0.02] border border-white/[0.06]
        hover:bg-white/[0.06] transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-6 text-center text-[11px] tabular-nums text-white/40 font-english flex-shrink-0">
          {juzNumber}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-white/80 font-english truncate group-hover:text-white">
            {t("juzNumber", { number: juzNumber })}
          </p>
          <p className="text-[11px] text-white/40 font-english mt-0.5 truncate">
            {surahRange}
          </p>
        </div>
      </div>
      <span className="text-[11px] text-white/40 font-english tabular-nums flex-shrink-0">
        {t("verses", { count: versesCount })}
      </span>
    </Link>
  );
}
