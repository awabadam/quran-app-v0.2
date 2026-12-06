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
      className="group flex items-center justify-between gap-4 -mx-3 rounded-lg px-3 py-3 hover:bg-surface-2 transition-colors duration-150"
    >
      <span className="min-w-0">
        <span className="block text-sm text-ink font-english">{t("label")}</span>
        <span className="mt-1 block truncate text-xs text-ink-3 font-english">
          <bdi>{lastRead.surahName}</bdi>
          {lastRead.verseNumber && (
            <>
              <span className="mx-1.5 text-ink-4" aria-hidden="true">·</span>
              <span className="tabular-nums">{t("verse", { number: lastRead.verseNumber })}</span>
            </>
          )}
          <span className="mx-1.5 text-ink-4" aria-hidden="true">·</span>
          <span className="tabular-nums">{getRelativeTime(lastRead.timestamp)}</span>
        </span>
      </span>
      <span
        lang="ar"
        dir="rtl"
        className="shrink-0 font-Scheherazade_New text-[1.6rem] leading-none text-ink"
      >
        {lastRead.surahArabic}
      </span>
    </Link>
  );
}
