"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useBookmarks, type Bookmark } from "@/context/BookmarkContext";
import { PageShell, PageHeader } from "@/components/PageShell";
import BookmarkRow from "@/components/bookmarks/BookmarkRow";
import EmptyBookmarks from "@/components/bookmarks/EmptyBookmarks";
import { surahs } from "@/lib/surahs";
import { cn } from "@/lib/utils";

type Order = "recent" | "mushaf";
const ORDER_KEY = "quran-bookmarks-order";

const surahById = new Map(surahs.map((s) => [s.id, s]));

/** "2 days ago", "yesterday", "just now"… in the UI language. */
function useSavedAgo() {
  const locale = useLocale();
  return useMemo(() => {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    const steps: [Intl.RelativeTimeFormatUnit, number][] = [
      ["year", 365 * 864e5],
      ["month", 30 * 864e5],
      ["week", 7 * 864e5],
      ["day", 864e5],
      ["hour", 36e5],
      ["minute", 6e4],
    ];
    return (ts: number) => {
      const diff = ts - Date.now();
      for (const [unit, ms] of steps) {
        if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit);
      }
      return rtf.format(0, "minute");
    };
  }, [locale]);
}

export default function BookmarksPage() {
  const t = useTranslations("bookmarks");
  const locale = useLocale();
  const { bookmarks, addBookmark, removeBookmark } = useBookmarks();
  const savedAgo = useSavedAgo();

  // Bookmarks load from storage in an effect: don't flash the empty state before they arrive.
  const [ready, setReady] = useState(false);
  const [order, setOrder] = useState<Order>("recent");
  useEffect(() => {
    try {
      if (localStorage.getItem(ORDER_KEY) === "mushaf") setOrder("mushaf");
    } catch {}
    setReady(true);
  }, []);
  const chooseOrder = (next: Order) => {
    setOrder(next);
    try {
      localStorage.setItem(ORDER_KEY, next);
    } catch {}
  };

  // Names saved as "" (e.g. from the phone reader) fall back to the surah list.
  const nameOf = useCallback(
    (b: Bookmark) => {
      const s = surahById.get(b.surahId);
      if (locale === "ar") return b.arabicName || s?.arabic || String(b.surahId);
      return b.surahName || s?.name || String(b.surahId);
    },
    [locale],
  );

  const onRemove = useCallback(
    (b: Bookmark) => {
      removeBookmark(b.surahId, b.verseNumber);
      toast(t("removedToast", { surah: nameOf(b), verse: `${b.surahId}:${b.verseNumber}` }), {
        action: { label: t("undo"), onClick: () => addBookmark(b) },
      });
    },
    [removeBookmark, addBookmark, nameOf, t],
  );

  const recent = useMemo(
    () => [...bookmarks].sort((a, b) => b.timestamp - a.timestamp),
    [bookmarks],
  );
  const groups = useMemo(() => {
    const bySurah = new Map<number, Bookmark[]>();
    for (const b of bookmarks) {
      const list = bySurah.get(b.surahId);
      if (list) list.push(b);
      else bySurah.set(b.surahId, [b]);
    }
    return [...bySurah.entries()]
      .sort(([a], [b]) => a - b)
      .map(([surahId, list]) => ({
        surahId,
        items: list.sort((a, b) => a.verseNumber - b.verseNumber),
      }));
  }, [bookmarks]);

  const count = bookmarks.length;

  const orderToggle = count > 1 && (
    <div role="group" aria-label={t("sortLabel")} className="flex items-center rounded-full bg-ink/[0.04] p-0.5">
      {(["recent", "mushaf"] as const).map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={order === o}
          onClick={() => chooseOrder(o)}
          className={cn(
            "h-8 px-3 rounded-full text-[13px] font-english transition-colors",
            order === o ? "bg-surface text-ink shadow-sm" : "text-ink-3 hover:text-ink",
          )}
        >
          {o === "recent" ? t("sortRecent") : t("sortMushaf")}
        </button>
      ))}
    </div>
  );

  return (
    <PageShell size="wide" className="pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16">
      <div className="mx-auto max-w-2xl">
        <PageHeader
          title={t("title")}
          subtitle={ready && count > 0 ? t("savedVerses", { count }) : undefined}
          action={ready ? orderToggle : undefined}
          className="flex-wrap"
        />

        {!ready ? null : count === 0 ? (
          <EmptyBookmarks />
        ) : order === "recent" ? (
          <ul>
            {recent.map((b) => (
              <BookmarkRow
                key={`${b.surahId}:${b.verseNumber}`}
                bookmark={b}
                surahName={nameOf(b)}
                showSurah
                savedAgo={savedAgo(b.timestamp)}
                onRemove={onRemove}
              />
            ))}
          </ul>
        ) : (
          <div className="space-y-8">
            {groups.map(({ surahId, items }) => {
              const s = surahById.get(surahId);
              const first = items[0];
              return (
                <section key={surahId} aria-labelledby={`bm-surah-${surahId}`}>
                  <h2 id={`bm-surah-${surahId}`} className="flex items-baseline gap-3 pb-1">
                    <span className="text-xs font-english text-ink-3 tabular-nums">{surahId}</span>
                    <bdi className="text-sm font-english font-medium text-ink">
                      {first.surahName || s?.name}
                    </bdi>
                    <span aria-hidden="true" className="flex-1" />
                    <span lang="ar" dir="rtl" className="font-Scheherazade_New text-lg text-ink-3">
                      {first.arabicName || s?.arabic}
                    </span>
                  </h2>
                  <ul>
                    {items.map((b) => (
                      <BookmarkRow
                        key={`${b.surahId}:${b.verseNumber}`}
                        bookmark={b}
                        surahName={nameOf(b)}
                        showSurah={false}
                        onRemove={onRemove}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </PageShell>
  );
}
