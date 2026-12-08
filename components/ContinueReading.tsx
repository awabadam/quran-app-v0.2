"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { surahs, surahLabel, VERSE_COUNTS } from "@/lib/surahs";
import { useLastRead } from "@/components/home/useLastRead";

/** Surahs people return to most (Friday, nightly, weekly). */
const OFTEN_READ = [18, 36, 55, 67];

const shell =
  "flex min-h-[14.5rem] flex-col rounded-2xl bg-ink/[0.04] p-5 md:min-h-[16.5rem] md:p-8";

/**
 * The home page's first answer to "where do I pick up?": the reader's last
 * position (surah, verse, how far through) or, for a first-time reader, a
 * start at Al-Fatihah. One primary action; everything else stays quiet.
 */
export default function ContinueReading() {
  const t = useTranslations("home");
  const tCont = useTranslations("continueReading");
  const tHero = useTranslations("hero");
  const tBrowser = useTranslations("browser");
  const lastRead = useLastRead();
  const locale = useLocale();
  const isArabic = locale === "ar";

  const relativeTime = (timestamp: string) => {
    const diffMs = Date.now() - new Date(timestamp).getTime();
    const mins = Math.floor(diffMs / 60000);
    const hours = Math.floor(diffMs / 3600000);
    const days = Math.floor(diffMs / 86400000);
    if (Number.isNaN(mins)) return "";
    if (mins < 1) return tCont("justNow");
    if (mins < 60) return tCont("minutesAgo", { count: mins });
    if (hours < 24) return tCont("hoursAgo", { count: hours });
    if (days < 7) return tCont("daysAgo", { count: days });
    return new Date(timestamp).toLocaleDateString();
  };

  let card: React.ReactNode;

  if (lastRead === undefined) {
    // Server render / hydration: hold the space so nothing jumps.
    card = <div aria-hidden="true" className={shell} />;
  } else if (lastRead) {
    const surah = surahs.find((s) => s.id === lastRead.surahId);
    const total = VERSE_COUNTS[lastRead.surahId - 1] ?? 0;
    const verse = Math.min(Math.max(lastRead.verseNumber || 1, 1), total || 1);
    const percent = total ? Math.round((verse / total) * 100) : 0;
    const finished = total > 0 && verse >= total && lastRead.surahId < 114;
    const next = finished ? surahs.find((s) => s.id === lastRead.surahId + 1) : undefined;
    const href = next ? `/${next.id}` : `/${lastRead.surahId}?verse=${verse}`;
    const name = surah?.name ?? lastRead.surahName;
    const arabic = surah?.arabic ?? lastRead.surahArabic;

    card = (
      <Link href={href} className={`group ${shell} transition-colors duration-150 hover:bg-ink/[0.06]`}>
        <span className="flex items-baseline justify-between gap-4 text-[13px] text-ink-3 font-english">
          <span>{tCont("label")}</span>
          <span className="tabular-nums">{relativeTime(lastRead.timestamp)}</span>
        </span>

        <span className="mt-6 flex items-end justify-between gap-6">
          <span className="min-w-0">
            <bdi className="block truncate text-2xl leading-tight text-ink font-english md:text-[1.75rem]">
              {isArabic ? t("surahNumber", { number: lastRead.surahId }) : name}
            </bdi>
            <span className="mt-1.5 block text-sm tabular-nums text-ink-3 font-english">
              {finished ? t("finished") : t("verseOf", { verse, total })}
            </span>
          </span>
          <span
            lang="ar"
            dir="rtl"
            className="shrink-0 font-Scheherazade_New text-[2.75rem] leading-none text-ink md:text-[3.25rem]"
          >
            {arabic}
          </span>
        </span>

        <span
          className="mt-6 block h-1 overflow-hidden rounded-full bg-ink/[0.08]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={t("percentRead", { percent })}
        >
          <span className="block h-full rounded-full bg-ink-2" style={{ width: `${percent}%` }} />
        </span>

        <span className="mt-auto flex items-center justify-between gap-4 pt-6">
          <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-on-accent font-english transition-[filter] duration-150 group-hover:brightness-110">
            {next ? t("readNext", { name: surahLabel(next, locale) }) : t("resume")}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </span>
          <span className="text-xs tabular-nums text-ink-3 font-english">
            {t("percentRead", { percent })}
          </span>
        </span>
      </Link>
    );
  } else {
    card = (
      <Link href="/1" className={`group ${shell} transition-colors duration-150 hover:bg-ink/[0.06]`}>
        <span className="text-[13px] text-ink-3 font-english">{t("startLabel")}</span>

        <span className="mt-6 flex items-end justify-between gap-6">
          <span className="min-w-0">
            <bdi className="block truncate text-2xl leading-tight text-ink font-english md:text-[1.75rem]">
              {isArabic ? t("surahNumber", { number: 1 }) : "Al-Fatihah"}
            </bdi>
            <span className="mt-1.5 block text-sm text-ink-3 font-english">
              {t("fatihahMeaning")}
              <span className="mx-1.5 text-ink-4" aria-hidden="true">·</span>
              <span className="tabular-nums">{tBrowser("verses", { count: 7 })}</span>
            </span>
          </span>
          <span
            lang="ar"
            dir="rtl"
            className="shrink-0 font-Scheherazade_New text-[2.75rem] leading-none text-ink md:text-[3.25rem]"
          >
            الفاتحة
          </span>
        </span>

        <span className="mt-auto flex items-center pt-6">
          <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-on-accent font-english transition-[filter] duration-150 group-hover:brightness-110">
            {t("startCta")}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </span>
        </span>
      </Link>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {card}

      {/* One line; scrolls sideways on narrow phones rather than wrapping. */}
      <nav
        aria-label={tHero("quickRead")}
        className="scrollbar-hide -mx-4 flex items-center overflow-x-auto whitespace-nowrap px-4 md:mx-0 md:px-1"
      >
        <h2 className="me-2 shrink-0 text-[13px] text-ink-3 font-english">{tHero("quickRead")}</h2>
        {OFTEN_READ.map((id) => {
          const s = surahs.find((x) => x.id === id)!;
          return (
            <Link
              key={id}
              href={`/${id}`}
              className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm text-ink-2 font-english transition-colors duration-150 hover:bg-ink/[0.04] hover:text-ink"
            >
              <bdi>{surahLabel(s, locale)}</bdi>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
