"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { type StreakData, formatLocalDate, getDayStatus } from "@/lib/streaks";

interface StreakBannerProps {
  streakData: StreakData;
  categories: string[];
}

/**
 * Quiet streak readout: one line of text over the last seven days as dots.
 * Sized to sit in the page header's action slot.
 */
export default function StreakBanner({ streakData, categories }: StreakBannerProps) {
  const t = useTranslations("athkar");

  const days = useMemo(() => {
    const result: { date: string; isToday: boolean }[] = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      result.push({ date: formatLocalDate(d), isToday: i === 0 });
    }
    return result;
  }, []);

  const hasStreak = streakData.currentStreak > 0;

  return (
    <div className="flex flex-col items-end gap-2">
      <p className="text-xs font-english text-ink-3 tabular-nums">
        {hasStreak ? t("streakDays", { count: streakData.currentStreak }) : t("noStreak")}
      </p>

      {/* Oldest → today, reading in the interface direction */}
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {days.map((day) => {
          const status = getDayStatus(day.date, categories, streakData.completionLog);
          return (
            <span
              key={day.date}
              className={`size-2 rounded-full transition-colors duration-300
                ${status === "full"
                  ? "bg-accent"
                  : status === "partial"
                    ? "bg-accent/40"
                    : "bg-ink/15"
                }
                ${day.isToday ? "ring-1 ring-ink-3 ring-offset-2 ring-offset-bg" : ""}`}
            />
          );
        })}
      </div>
    </div>
  );
}
