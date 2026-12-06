"use client";
import { generateVerseShareImage } from "@/lib/shareImage";
import { useShareActions } from "@/components/ShareMenu";
import { useTranslations } from "next-intl";

// ─── Verse share: "Share text" / "Share image" in the verse popover ───

export function VerseShareButtons({
  verseKey,
  verseText,
  translation,
  surahName,
  arabicName,
}: {
  verseKey: string;
  verseText: string;
  translation: string;
  surahName: string;
  arabicName: string;
}) {
  const tShare = useTranslations("share");
  const { busy, shareAsText, shareAsImage } = useShareActions({
    text: `${verseText}${translation ? `\n\n\u201C${translation}\u201D` : ""}\n\n\u2014 ${surahName} ${verseKey}`,
    title: `${surahName} ${verseKey}`,
    filename: `verse-${verseKey.replace(":", "-")}.png`,
    makeImage: () => generateVerseShareImage({ verseText, translation, surahName, arabicName, verseKey }),
  });
  const cls =
    "px-3 py-1.5 rounded-lg text-xs font-english text-ink-2 hover:bg-ink/5 hover:text-ink disabled:opacity-50 transition-colors duration-150";
  return (
    <>
      <button onClick={(e) => { e.stopPropagation(); shareAsText(); }} disabled={!!busy} className={cls}>
        {tShare("shareText")}
      </button>
      <span className="w-px h-4 bg-line" />
      <button onClick={(e) => { e.stopPropagation(); shareAsImage(); }} disabled={!!busy} className={cls}>
        {busy === "image" ? tShare("making") : tShare("shareImage")}
      </button>
    </>
  );
}
