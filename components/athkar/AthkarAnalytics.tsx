"use client";
import { useMemo, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { StreakData } from "@/lib/streaks";
import {
  ATHKAR_CATEGORIES,
  summarizeCategory,
  summarizeDays,
  type AthkarCategory,
  type Counts,
  type History,
} from "@/lib/athkarProgress";

interface AthkarAnalyticsProps {
  counts: Counts;
  history: History;
  streakData: StreakData;
  /** Jump to a category in the Today view */
  onOpenCategory: (category: AthkarCategory) => void;
}

const RANGES = [7, 30] as const;

// Two columns on mobile, four from sm; hairlines only between neighbours.
const STAT_CELL = [
  "pe-4",
  "border-s border-line ps-4 sm:px-5",
  "pe-4 sm:border-s sm:border-line sm:px-5",
  "border-s border-line ps-4 sm:px-5",
];

/**
 * Progress across every athkar category: today's completion, recent totals,
 * a per-day chart and the streak. Rendered only after mount (it reads dates
 * and localStorage-derived data), so no hydration concerns.
 */
export default function AthkarAnalytics({ counts, history, streakData, onOpenCategory }: AthkarAnalyticsProps) {
  const t = useTranslations("athkar");
  const format = useFormatter();
  const locale = useLocale();
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);

  const today = useMemo(
    () => ATHKAR_CATEGORIES.map((cat) => ({ cat, ...summarizeCategory(cat, counts) })),
    [counts]
  );
  const tapsToday = today.reduce((n, c) => n + c.taps, 0);

  const week = useMemo(() => summarizeDays(history, streakData.completionLog, 7), [history, streakData]);
  const tapsWeek = week.reduce((n, d) => n + d.taps, 0);

  const days = useMemo(
    () => summarizeDays(history, streakData.completionLog, range),
    [history, streakData, range]
  );
  const rangeTaps = days.reduce((n, d) => n + d.taps, 0);
  const activeDays = days.filter((d) => d.taps > 0).length;
  const fullDays = days.filter((d) => d.fullCategories === ATHKAR_CATEGORIES.length).length;

  const dayLabel = (date: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, opts).format(new Date(`${date}T00:00:00`));

  const n = (v: number) => format.number(v);

  const stats = [
    { label: t("tapsToday"), value: n(tapsToday) },
    { label: t("tapsLast7"), value: n(tapsWeek) },
    { label: t("currentStreak"), value: n(streakData.currentStreak), unit: t("daysUnit", { count: streakData.currentStreak }) },
    { label: t("bestStreak"), value: n(streakData.longestStreak), unit: t("daysUnit", { count: streakData.longestStreak }) },
  ];

  return (
    <div className="flex flex-col gap-10">
      {/* Headline figures — hairline-separated, no cards */}
      <dl className="grid grid-cols-2 gap-y-6 sm:grid-cols-4 border-b border-line pb-6">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={`flex flex-col gap-1 ${STAT_CELL[i]}`}
          >
            <dt className="text-[13px] text-ink-3 font-english">{s.label}</dt>
            <dd className="flex items-baseline gap-1.5 font-english tabular-nums">
              <span className="text-2xl font-medium text-ink">{s.value}</span>
              {s.unit && <span className="text-[13px] text-ink-3">{s.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-5 lg:gap-12">
        {/* Today, every category */}
        <section aria-labelledby="athkar-today-heading" className="lg:col-span-2">
          <h2 id="athkar-today-heading" className="mb-4 text-base font-english font-medium text-ink text-balance">
            {t("todayByCategory")}
          </h2>
          <ul className="flex flex-col">
            {today.map(({ cat, done, total }) => {
              const pct = total ? done / total : 0;
              const full = done >= total;
              return (
                <li key={cat}>
                  <button
                    type="button"
                    onClick={() => onOpenCategory(cat)}
                    className="group -mx-2 flex w-[calc(100%+1rem)] flex-col gap-2 rounded-lg px-2 py-3 text-start transition-colors hover:bg-surface"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-english text-ink-2 group-hover:text-ink transition-colors">
                        {t(cat)}
                      </span>
                      <span dir="ltr" className={`text-xs font-english tabular-nums ${full ? "text-accent" : "text-ink-3"}`}>
                        {n(done)}/{n(total)}
                      </span>
                    </span>
                    <span
                      role="progressbar"
                      aria-label={t(cat)}
                      aria-valuemin={0}
                      aria-valuemax={total}
                      aria-valuenow={done}
                      aria-valuetext={t("completedOf", { completed: done, total })}
                      className="block h-1.5 w-full overflow-hidden rounded-full bg-ink/10"
                    >
                      <span
                        className="block h-full rounded-full bg-accent transition-[width] duration-300 ease-out motion-reduce:transition-none"
                        style={{ width: `${pct * 100}%` }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Per-day chart */}
        <section aria-labelledby="athkar-daily-heading" className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="athkar-daily-heading" className="text-base font-english font-medium text-ink text-balance">
              {t("dailyProgress")}
            </h2>
            <div role="group" aria-label={t("chartRange")} className="inline-flex gap-1 rounded-lg border border-line p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={range === r}
                  onClick={() => setRange(r)}
                  className={`h-7 rounded-md px-2.5 text-xs font-english tabular-nums transition-colors
                    ${range === r ? "bg-surface-2 text-ink" : "text-ink-3 hover:text-ink"}`}
                >
                  {t("rangeDays", { count: r })}
                </button>
              ))}
            </div>
          </div>

          <div
            role="img"
            aria-label={t("chartSummary", {
              days: range,
              active: activeDays,
              full: fullDays,
              taps: rangeTaps,
            })}
          >
            <div className="relative h-40 border-b border-line" aria-hidden="true">
              {/* 100% and 50% guides */}
              <div className="absolute inset-x-0 top-0 border-t border-dashed border-line" />
              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
              <span className="absolute -top-2 end-0 bg-bg ps-1.5 text-[11px] leading-none text-ink-3 font-english tabular-nums">
                {format.number(1, { style: "percent" })}
              </span>

              <div className={`absolute inset-0 flex items-end ${range === 7 ? "gap-3 sm:gap-5 pe-10" : "gap-[3px] sm:gap-1 pe-10"}`}>
                {days.map((d, i) => {
                  const pct = d.total ? d.done / d.total : 0;
                  const full = d.fullCategories === ATHKAR_CATEGORIES.length;
                  const isToday = i === days.length - 1;
                  return (
                    <div
                      key={d.date}
                      title={t("barLabel", {
                        date: dayLabel(d.date, { weekday: "short", day: "numeric", month: "short" }),
                        done: d.done,
                        total: d.total,
                        taps: d.taps,
                      })}
                      className="flex h-full flex-1 items-end"
                    >
                      <div
                        className={`w-full rounded-t-[3px] transition-[height] duration-300 ease-out motion-reduce:transition-none
                          ${d.taps === 0 ? "bg-ink/10" : full ? "bg-accent" : "bg-accent/45"}
                          ${isToday && d.taps === 0 ? "bg-ink/20" : ""}`}
                        style={{ height: d.taps === 0 ? "2px" : `max(3px, ${pct * 100}%)` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Day labels */}
            <div
              className={`mt-2 flex text-[11px] text-ink-3 font-english tabular-nums pe-10 ${range === 7 ? "gap-3 sm:gap-5" : "justify-between"}`}
              aria-hidden="true"
            >
              {range === 7
                ? days.map((d, i) => (
                    <span key={d.date} className={`flex-1 text-center ${i === days.length - 1 ? "text-ink-2" : ""}`}>
                      {i === days.length - 1 ? t("streakToday") : dayLabel(d.date, { weekday: "short" })}
                    </span>
                  ))
                : [
                    <span key="start">{dayLabel(days[0].date, { day: "numeric", month: "short" })}</span>,
                    <span key="mid">{dayLabel(days[Math.floor(days.length / 2)].date, { day: "numeric", month: "short" })}</span>,
                    <span key="end" className="text-ink-2">{t("streakToday")}</span>,
                  ]}
            </div>
          </div>

          {rangeTaps > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-3 font-english">
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-sm bg-accent" aria-hidden="true" />
              {t("legendFull")}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-sm bg-accent/45" aria-hidden="true" />
              {t("legendPartial")}
            </span>
          </div>
          ) : (
            <p className="mt-4 text-[13px] text-ink-3 font-english text-pretty">{t("chartEmpty")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
