"use client";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { progressKey, type AthkarCategory, type Counts, type Thikr } from "@/lib/athkarProgress";
import ProgressRing from "./ProgressRing";

interface AthkarOverviewProps {
  category: AthkarCategory;
  items: Thikr[];
  counts: Counts;
  isArabicUI: boolean;
  /** Open the recitation flow at this position */
  onOpen: (index: number) => void;
  onResetAll: () => void;
}

/** First line-ish of a thikr: enough words to recognise it in the list. */
function opening(text: string) {
  const words = text.replace(/[{}*]/g, " ").split(/\s+/).filter(Boolean);
  return words.slice(0, 12).join(" ");
}

/**
 * One category at a glance: a summary with the primary action (begin or
 * continue where you left off) and a quiet list of every thikr with its
 * count state. Every row opens the recitation flow at that thikr.
 */
export default function AthkarOverview({
  category,
  items,
  counts,
  isArabicUI,
  onOpen,
  onResetAll,
}: AthkarOverviewProps) {
  const t = useTranslations("athkar");
  const countOf = (w: Thikr) => counts[progressKey(category, w.id)] || 0;

  const doneCount = items.filter((w) => countOf(w) >= w.count).length;
  const allDone = doneCount === items.length;
  const started = items.some((w) => countOf(w) > 0);
  const firstOpen = items.findIndex((w) => countOf(w) < w.count);

  const primaryLabel = allDone ? t("readAgain") : started ? t("continueAt") : t("begin");

  return (
    <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-16">
      {/* Summary + primary action */}
      <section className="mb-6 lg:mb-0 lg:sticky lg:top-28 lg:self-start">
        <div className="flex items-baseline justify-between gap-4 lg:block">
          <h2 className={cn("font-medium text-ink text-balance", isArabicUI ? "font-Scheherazade_New text-2xl" : "font-english text-lg")}>{t(`${category}Title`)}</h2>
          <p className="text-[13px] text-ink-3 font-english tabular-nums lg:mt-1">
            {t("completedOf", { completed: doneCount, total: items.length })}
          </p>
        </div>

        <div
          className="mt-3 h-1 overflow-hidden rounded-full bg-ink/[0.06]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={doneCount}
          aria-label={t(`${category}Title`)}
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out motion-reduce:transition-none"
            style={{ width: `${(doneCount / Math.max(items.length, 1)) * 100}%` }}
          />
        </div>

        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() => onOpen(allDone ? 0 : Math.max(firstOpen, 0))}
            className={cn(
              "h-11 flex-1 rounded-full px-6 font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 lg:flex-none",
              isArabicUI ? "font-Scheherazade_New text-lg" : "font-english text-sm",
              allDone ? "bg-ink/[0.06] text-ink hover:bg-ink/10" : "bg-accent text-on-accent hover:opacity-90"
            )}
          >
            {primaryLabel}
          </button>
          {started && (
            <button
              type="button"
              onClick={onResetAll}
              className="h-11 rounded-full px-3 text-[13px] font-english text-ink-3 transition-colors hover:bg-ink/[0.04] hover:text-ink"
            >
              {t("resetAll")}
            </button>
          )}
        </div>
      </section>

      {/* Every thikr, in reading order */}
      <ol className="-mx-3 flex max-w-2xl flex-col">
        {items.map((w, i) => {
          const count = countOf(w);
          const done = count >= w.count;
          const title = t(`${category}_${w.id}_title`);
          const state = done
            ? t("doneShort")
            : count > 0
              ? t("rowProgress", { current: count, total: w.count })
              : t("rowTimes", { count: w.count });
          return (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => onOpen(i)}
                aria-label={t("rowLabel", { title, state })}
                data-thikr-row={i}
                className="group flex w-full items-center gap-4 rounded-xl px-3 py-3 text-start transition-colors hover:bg-ink/[0.04] focus-visible:bg-ink/[0.04]"
              >
                {/* Position, doubling as the count state */}
                <span className="relative grid size-8 shrink-0 place-items-center">
                  <ProgressRing value={count / w.count} stroke={6} className="absolute inset-0 size-8" />
                  {done ? (
                    <svg className="size-3.5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="text-[11px] font-english tabular-nums text-ink-3">{i + 1}</span>
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-[15px] transition-colors",
                      isArabicUI ? "font-Scheherazade_New text-base" : "font-english",
                      done ? "text-ink-3" : "text-ink"
                    )}
                  >
                    {title}
                  </span>
                  <span
                    lang="ar"
                    dir="rtl"
                    className={cn(
                      "mt-0.5 block truncate font-Scheherazade_New text-arabic-sm leading-[1.9] transition-colors",
                      isArabicUI ? "text-right" : "text-left",
                      done ? "text-ink-4" : "text-ink-3"
                    )}
                  >
                    {opening(w.text)}
                  </span>
                </span>

                <span
                  dir="ltr"
                  aria-hidden="true"
                  className={cn(
                    "shrink-0 text-xs font-english tabular-nums",
                    done ? "text-transparent" : count > 0 ? "text-ink-2" : "text-ink-4"
                  )}
                >
                  {done ? "" : count > 0 ? `${count}/${w.count}` : w.count > 1 ? `×${w.count}` : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
