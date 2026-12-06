"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

interface ReadingProgress {
  surahId: number;
  surahName: string;
  surahArabic: string;
  verseNumber?: number;
  timestamp: string;
}

export default function ContinueReading() {
  const t = useTranslations("continueReading");
  const [lastRead, setLastRead] = useState<ReadingProgress | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("readingProgress");
    if (saved) {
      try {
        setLastRead(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse reading progress:", e);
      }
    }
  }, []);

  const getRelativeTime = (timestamp: string) => {
    const now = new Date();
    const then = new Date(timestamp);
    const diffMs = now.getTime() - then.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t("justNow");
    if (diffMins < 60) return t("minutesAgo", { count: diffMins });
    if (diffHours < 24) return t("hoursAgo", { count: diffHours });
    if (diffDays < 7) return t("daysAgo", { count: diffDays });
    return then.toLocaleDateString();
  };

  if (!mounted || !lastRead) return null;

  return (
    <Link
      href={`/${lastRead.surahId}${lastRead.verseNumber ? `?verse=${lastRead.verseNumber}` : ""}`}
      className="block px-3 py-3 rounded-xl hover:bg-white/[0.04] transition-colors"
    >
      <p dir="rtl" className="font-Scheherazade_New text-[1.65rem] text-white leading-none">
        {lastRead.surahArabic}
      </p>
      <p className="mt-2 text-[13px] text-white/55 font-english">
        {t("label")}
        <span className="mx-2 text-white/20" aria-hidden="true">·</span>
        {lastRead.surahName}
        {lastRead.verseNumber && (
          <>
            <span className="mx-2 text-white/20" aria-hidden="true">·</span>
            {t("verse", { number: lastRead.verseNumber })}
          </>
        )}
        <span className="mx-2 text-white/20" aria-hidden="true">·</span>
        {getRelativeTime(lastRead.timestamp)}
      </p>
    </Link>
  );
}
