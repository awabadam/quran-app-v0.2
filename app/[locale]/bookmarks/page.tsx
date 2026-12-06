"use client";

import { useBookmarks, Bookmark } from "@/context/BookmarkContext";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { PageShell, PageHeader } from "@/components/PageShell";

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
    <PageShell size="narrow">
      <PageHeader
        title={t("title")}
        subtitle={t("savedVerses", { count: bookmarks.length })}
      />

      {sortedGroups.length > 0 ? (
        <div className="space-y-8">
          {sortedGroups.map((group) => {
            const first = group[0];
            return (
              <div key={first.surahId}>
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs font-english text-white/35 tabular-nums">{first.surahId}</span>
                  <h2 className="text-sm font-english text-white/80 font-medium">{first.surahName}</h2>
                  <span dir="rtl" className="text-base text-white/45 font-Scheherazade_New">{first.arabicName}</span>
                </div>
                <div className="space-y-2">
                    {group.map((bookmark) => (
                        <Link
                          key={`${bookmark.surahId}-${bookmark.verseNumber}`}
                          href={`/${bookmark.surahId}?verse=${bookmark.verseNumber}`}
                          className="flex items-start gap-3 p-4 rounded-2xl
                            bg-white/[0.02] border border-white/[0.06]
                            hover:bg-white/[0.04]
                            transition-colors group"
                        >
                          <span className="text-xs font-english text-white/40 mt-1 shrink-0 tabular-nums">
                            {bookmark.surahId}:{bookmark.verseNumber}
                          </span>
                          <p dir="rtl" className="flex-1 text-white/80 font-Scheherazade_New text-lg leading-loose line-clamp-2">
                            {bookmark.verseText}
                          </p>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              removeBookmark(bookmark.surahId, bookmark.verseNumber);
                            }}
                            className="shrink-0 mt-1 p-1 rounded-lg
                              text-white/30 hover:text-red-300 hover:bg-red-400/10
                              transition-colors sm:opacity-0 sm:group-hover:opacity-100"
                            title="Remove bookmark"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </Link>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
          <p className="text-white/70 font-english text-sm">{t("noBookmarks")}</p>
          <p className="text-xs text-white/35 font-english mt-1">
            {t("hoverToBookmark")}
          </p>
        </div>
      )}
    </PageShell>
  );
}
