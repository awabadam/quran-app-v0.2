"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

interface ChapterCardProps {
  id: number;
  arName: string;
  enName: string;
  verses: number;
  place: string;
}

export default function ChapterCard({
  id,
  arName,
  enName,
  verses,
  place,
}: ChapterCardProps) {
  const t = useTranslations("surah");

  return (
    <Link
      href={`/${id}`}
      className="group flex items-center gap-3 border-t border-line px-3 py-3 hover:bg-surface-2 transition-colors duration-150"
    >
      <span className="w-7 shrink-0 text-xs tabular-nums text-ink-3 font-english">
        {id}
      </span>
      <div className="min-w-0 flex-1">
        <p
          dir="ltr"
          className="truncate text-[15px] leading-snug text-ink font-english rtl:text-right"
        >
          {enName}
        </p>
        <p className="mt-0.5 truncate text-xs text-ink-3 font-english">
          {place === "makkah" ? t("meccan") : t("medinan")}
          <span className="mx-1.5 text-ink-4" aria-hidden="true">·</span>
          <span className="tabular-nums">{verses}</span> {t("ayahs")}
        </p>
      </div>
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
