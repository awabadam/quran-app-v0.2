"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";
import { BookmarkMinus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import AyahMarker from "@/components/AyahMarker";
import type { Bookmark } from "@/context/BookmarkContext";

export interface BookmarkRowProps {
  bookmark: Bookmark;
  surahName: string;
  /** Show the surah name in the meta line (the flat "recent" list). */
  showSurah: boolean;
  /** Relative save time, e.g. "2 days ago"; omitted in mushaf order. */
  savedAgo?: string;
  onRemove: (b: Bookmark) => void;
}

function BookmarkRow({ bookmark: b, surahName, showSurah, savedAgo, onRemove }: BookmarkRowProps) {
  const t = useTranslations("bookmarks");
  const key = `${b.surahId}:${b.verseNumber}`;

  return (
    <li className="group relative">
      <Link
        href={`/${b.surahId}?verse=${b.verseNumber}`}
        aria-label={t("openVerse", { surah: surahName, verse: key })}
        className="block -mx-3 px-3 py-4 rounded-xl transition-colors hover:bg-ink/[0.04]
          focus-visible:bg-ink/[0.04]"
      >
        <p className="flex flex-wrap items-baseline gap-x-2 pe-10 text-[13px] font-english text-ink-3">
          {showSurah && <bdi className="text-ink-2 font-medium">{surahName}</bdi>}
          <span dir="ltr" className="tabular-nums">{key}</span>
          {savedAgo && (
            <>
              <span aria-hidden="true" className="text-ink-4">·</span>
              <span>{savedAgo}</span>
            </>
          )}
        </p>
        {b.verseText ? (
          <p
            lang="ar"
            dir="rtl"
            className="mt-2 font-Scheherazade_New text-arabic-base sm:text-arabic-lg text-ink text-start text-pretty"
          >
            {b.verseText}{" "}
            <AyahMarker number={b.verseNumber} />
          </p>
        ) : (
          <p className="mt-1.5 text-sm font-english text-ink-3">{t("openInReader")}</p>
        )}
      </Link>
      <button
        type="button"
        onClick={() => onRemove(b)}
        aria-label={`${t("remove")} ${key}`}
        title={t("remove")}
        className="absolute top-2.5 -end-1.5 size-9 rounded-lg flex items-center justify-center
          text-ink-4 hover:text-ink hover:bg-ink/[0.06] focus-visible:text-ink
          transition-[color,background-color,opacity]
          [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100
          [@media(hover:hover)]:focus-visible:opacity-100"
      >
        <BookmarkMinus className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </li>
  );
}

export default memo(BookmarkRow);
