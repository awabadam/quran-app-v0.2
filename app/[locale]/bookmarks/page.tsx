"use client";

import { useBookmarks, Bookmark } from "@/context/BookmarkContext";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { PageShell, PageHeader } from "@/components/PageShell";
import AyahMarker from "@/components/AyahMarker";

export default function BookmarksPage() {
  const t = useTranslations("bookmarks");
  const { bookmarks, removeBookmark } = useBookmarks();

  // Group bookmarks by surah
  const grouped = bookmarks.reduce<Record<number, Bookmark[]>>((acc, b) => {
    if (!acc[b.surahId]) acc[b.surahId] = [];
    acc[b.surahId].push(b);
    return acc;
  }, {});

  // Sort groups by surah ID, verses within each group by verse number
  const sortedGroups = Object.entries(grouped)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([, items]) => items.sort((a, b) => a.verseNumber - b.verseNumber));

  return (
    <PageShell size="wide">
      <div className="mx-auto max-w-2xl">
        <PageHeader
          title={t("title")}
          subtitle={bookmarks.length > 0 ? t("savedVerses", { count: bookmarks.length }) : undefined}
        />

        {sortedGroups.length > 0 ? (
          <div className="space-y-10">
            {sortedGroups.map((group) => {
              const first = group[0];
              return (
                <section key={first.surahId}>
                  <div className="flex items-baseline gap-3 mb-2">
                    <span className="text-xs font-english text-ink-3 tabular-nums">{first.surahId}</span>
                    <h2 className="text-sm font-english text-ink font-medium">
                      <bdi>{first.surahName}</bdi>
                    </h2>
                    <span lang="ar" dir="rtl" className="ms-auto text-lg text-ink-3 font-Scheherazade_New">
                      {first.arabicName}
                    </span>
                  </div>
                  <ul className="divide-y divide-line border-y border-line">
                    {group.map((bookmark) => (
                      <li
                        key={`${bookmark.surahId}-${bookmark.verseNumber}`}
                        className="group relative flex items-start gap-3"
                      >
                        <Link
                          href={`/${bookmark.surahId}?verse=${bookmark.verseNumber}`}
                          className="flex flex-1 min-w-0 items-start gap-4 -ms-3 ps-3 pe-2 py-4 rounded-xl hover:bg-surface transition-colors"
                        >
                          <span dir="ltr" className="text-xs font-english text-ink-3 mt-2 shrink-0 tabular-nums w-12">
                            {bookmark.surahId}:{bookmark.verseNumber}
                          </span>
                          <p lang="ar" dir="rtl" className="flex-1 min-w-0 text-ink font-Scheherazade_New text-arabic-base text-start line-clamp-2">
                            {bookmark.verseText}
                          </p>
                        </Link>
                        <button
                          onClick={() => removeBookmark(bookmark.surahId, bookmark.verseNumber)}
                          aria-label={t("remove")}
                          title={t("remove")}
                          className="shrink-0 mt-3.5 size-8 rounded-lg flex items-center justify-center
                            text-ink-3 hover:text-red-400 hover:bg-red-500/10
                            transition-[color,background-color,opacity] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-16 border-t border-line">
            <span aria-hidden="true" className="mb-5">
              <AyahMarker number={1} className="text-4xl" />
            </span>
            <p className="text-ink font-english text-[15px] font-medium">{t("noBookmarks")}</p>
            <p className="text-sm text-ink-3 font-english mt-1.5 max-w-xs text-pretty">
              {t("hoverToBookmark")}
            </p>
            <Link
              href="/1"
              className="mt-6 h-10 inline-flex items-center gap-2 px-4 rounded-lg border border-line
                text-sm text-ink hover:bg-surface-2 hover:border-line-strong transition-colors font-english"
            >
              {t("startReading")}
              <svg className="w-4 h-4 rtl:-scale-x-100" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        )}
      </div>
    </PageShell>
  );
}
