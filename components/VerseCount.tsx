"use client";

import { useBookmarks } from "@/context/BookmarkContext";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import AyahMarker from "./AyahMarker";
import { cn } from "@/lib/utils";

interface VerseCountProps {
  count: number;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseText?: string;
  /** Fitted mushaf lines are small, so the mark stays readable without growing past the words. */
  mark?: "reading" | "page";
  /** Exact mushaf: the page font's own ayah-number glyph replaces the drawn marker. */
  glyph?: React.ReactNode;
}

export default function VerseCount({
  count,
  surahId,
  surahName,
  arabicName,
  verseText,
  mark = "reading",
  glyph,
}: VerseCountProps) {
  const { addBookmark, removeBookmark, isBookmarked } = useBookmarks();
  const t = useTranslations("bookmarks");

  const bookmarked = surahId ? isBookmarked(surahId, count) : false;
  const canBookmark = !!(surahId && surahName && arabicName && verseText);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canBookmark) return;

    if (bookmarked) {
      removeBookmark(surahId!, count);
      toast(t("removedToast", { surah: surahName!, verse: `${surahId}:${count}` }));
    } else {
      addBookmark({
        surahId: surahId!,
        verseNumber: count,
        surahName: surahName!,
        arabicName: arabicName!,
        verseText: verseText!,
      });
      toast.success(t("addedToast", { surah: surahName!, verse: `${surahId}:${count}` }));
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!canBookmark) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick(e as unknown as React.MouseEvent);
    }
  };

  const markClass = mark === "page" ? "text-[1em]" : "text-[0.9em]";

  if (!canBookmark) {
    return glyph ? <>{glyph}</> : <AyahMarker number={count} className={cn("mx-[0.12em]", markClass)} />;
  }

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={onKeyDown}
      aria-pressed={bookmarked}
      aria-label={
        bookmarked
          ? t("removeVerse", { verse: `${surahId}:${count}` })
          : t("addVerse", { verse: `${surahId}:${count}` })
      }
      title={bookmarked ? t("remove") : t("add")}
      className={cn(
        "relative inline-block leading-none mx-[0.06em] px-[0.08em] py-[0.12em] rounded-md cursor-pointer select-none transition-colors duration-150",
        bookmarked ? "bg-accent-soft ring-1 ring-inset ring-accent-line" : "hover:bg-ink/5"
      )}
    >
      {glyph ?? <AyahMarker number={count} className={markClass} />}
      <span className="absolute -inset-x-1.5 -inset-y-2" aria-hidden />
    </span>
  );
}
