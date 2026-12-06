"use client";
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { type StreakData, formatLocalDate } from "@/lib/streaks";

interface StreakBannerProps {
  streakData: StreakData;
  categories: string[];
  className?: string;
}

/**
 * The streak, said plainly: how many days in a row, the rule that keeps it
 * going (a day counts once any one category is finished), and the last seven
 * days with their weekday so the dots read as a week.
 *
 * Reads the clock, so render it only after mount.
 */
export default function StreakBanner({ streakData, categories, className }: StreakBannerProps) {
  const t = useTranslations("athkar");
  const format = useFormatter();
  const log = streakData.completionLog;

  const days = useMemo(() => {
    const out: { key: string; date: Date; isToday: boolean; done: number }[] = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = formatLocalDate(d);
      const day = log[key] ?? {};
      out.push({ key, date: d, isToday: i === 0, done: categories.filter((c) => day[c] === true).length });
    }
    return out;
  }, [log, categories]);

  const streak = streakData.currentStreak;
  const todayCounted = days[days.length - 1].done > 0;
  const rule = streak === 0 ? t("streakRuleStart") : todayCounted ? t("streakRuleKept") : t("streakRuleKeep");

  return (
    <div className={cn("flex items-center gap-5", className)}>
      <div className="min-w-0 text-end">
        <p className="text-sm font-english text-ink tabular-nums">
          {streak > 0 ? t("streakCount", { count: streak }) : t("streakNone")}
        </p>
        <p className="mt-0.5 max-w-[13rem] text-xs font-english text-ink-3 text-pretty">{rule}</p>
      </div>

      {/* Oldest to today, in the reading direction */}
      <ol className="flex shrink-0 gap-1" aria-label={t("streakWeekLabel")}>
        {days.map((day) => {
          const label = t("streakDayTitle", {
            date: format.dateTime(day.date, { weekday: "long", day: "numeric", month: "short" }),
            done: day.done,
            total: categories.length,
          });
          return (
            <li key={day.key} title={label} className="flex w-4 flex-col items-center gap-1.5">
              <span className="sr-only">{label}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full transition-colors duration-300",
                  day.done > 0 ? "bg-accent" : day.isToday ? "ring-1 ring-inset ring-ink-3" : "bg-ink/15"
                )}
              />
              <span
                aria-hidden="true"
                className={cn("text-[10px] leading-none font-english", day.isToday ? "text-ink-2" : "text-ink-4")}
              >
                {format.dateTime(day.date, { weekday: "narrow" })}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
