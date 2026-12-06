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
      className="group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl
        bg-white/[0.02] border border-white/[0.06]
        hover:bg-white/[0.06] transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-6 text-center text-[11px] tabular-nums text-white/40 font-english flex-shrink-0">
          {id}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-white/80 font-english truncate group-hover:text-white">
            {enName}
          </p>
          <p className="text-[11px] text-white/40 font-english mt-0.5 truncate">
            {place === "makkah" ? t("meccan") : t("medinan")}
            <span className="mx-1.5 text-white/20" aria-hidden="true">·</span>
            {verses} {t("ayahs")}
          </p>
        </div>
      </div>

      <span
        dir="rtl"
        className="font-Scheherazade_New text-xl text-white/70 leading-none flex-shrink-0 group-hover:text-white"
      >
        {arName}
      </span>
    </Link>
  );
}
