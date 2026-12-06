"use client";

import { useBookmarks } from "@/context/BookmarkContext";
import { toast } from "sonner";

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

  const digits = String(count).length;
  const wide = digits >= 3;
  const size =
    mark === "page"
      ? {
          fontSize: "0.8em",
          height: "1.5em",
          minWidth: wide ? "2em" : "1.5em",
          paddingInline: wide ? "0.26em" : "0.1em",
        }
      : {
          fontSize: "0.56em",
          height: "1.72em",
          minWidth: wide ? "2.2em" : "1.72em",
          paddingInline: wide ? "0.32em" : "0.16em",
        };

  return (
    <span
      role={canBookmark ? "button" : undefined}
      tabIndex={canBookmark ? 0 : undefined}
      onClick={canBookmark ? handleClick : undefined}
      onKeyDown={canBookmark ? onKeyDown : undefined}
      aria-pressed={canBookmark ? bookmarked : undefined}
      aria-label={
        canBookmark
          ? bookmarked
            ? `Remove bookmark ${surahId}:${count}`
            : `Bookmark verse ${surahId}:${count}`
          : undefined
      }
      title={canBookmark ? (bookmarked ? "Remove bookmark" : "Bookmark this verse") : undefined}
      className={`relative inline-flex items-center justify-center align-middle mx-[0.32em] select-none
        font-english font-medium tabular-nums leading-none rounded-full border-[1.5px]
        focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40
        ${canBookmark ? "cursor-pointer" : ""}
        ${
          bookmarked
            ? "border-[hsl(43_46%_58%)] text-[hsl(43_55%_74%)] bg-[hsl(43_40%_48%/0.16)]"
            : "border-white/40 text-white/80 bg-white/[0.06] hover:text-white hover:border-white/60"
        }`}
      style={size}
    >
      {count}
      {canBookmark && <span className="absolute -inset-x-1.5 -inset-y-2" aria-hidden />}
    </span>
  );
}
