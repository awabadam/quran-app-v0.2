"use client";

import { useBookmarks } from "@/context/BookmarkContext";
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
}

export default function VerseCount({
  count,
  surahId,
  surahName,
  arabicName,
  verseText,
  mark = "reading",
}: VerseCountProps) {
  const { addBookmark, removeBookmark, isBookmarked } = useBookmarks();

  const bookmarked = surahId ? isBookmarked(surahId, count) : false;
  const canBookmark = !!(surahId && surahName && arabicName && verseText);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canBookmark) return;

    if (bookmarked) {
      removeBookmark(surahId!, count);
      toast(`${surahName} ${surahId}:${count} removed from bookmarks`);
    } else {
      addBookmark({
        surahId: surahId!,
        verseNumber: count,
        surahName: surahName!,
        arabicName: arabicName!,
        verseText: verseText!,
      });
      toast.success(`${surahName} ${surahId}:${count} bookmarked`);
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
    return <AyahMarker number={count} className={cn("mx-[0.12em]", markClass)} />;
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
          ? `Remove bookmark ${surahId}:${count}`
          : `Bookmark verse ${surahId}:${count}`
      }
      title={bookmarked ? "Remove bookmark" : "Bookmark this verse"}
      className={cn(
        "relative inline-block leading-none mx-[0.06em] px-[0.08em] py-[0.12em] rounded-md cursor-pointer select-none transition-colors duration-150",
        bookmarked ? "bg-accent-soft ring-1 ring-inset ring-accent-line" : "hover:bg-ink/5"
      )}
    >
      <AyahMarker number={count} className={markClass} />
      <span className="absolute -inset-x-1.5 -inset-y-2" aria-hidden />
    </span>
  );
}
