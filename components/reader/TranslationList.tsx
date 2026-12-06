"use client";
import { getLocaleTranslation } from "@/lib/translations";
import { useLocale, useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

/** Translation of the verses currently in view; fills the reader panel. */
export function TranslationList({
  verseKeys,
  translationMap,
  activeVerseKey,
  onPlay,
  emptyLabel,
  lang,
  dir = "ltr",
}: {
  verseKeys: string[];
  translationMap: Record<string, string>;
  activeVerseKey?: string | null;
  onPlay?: (verseKey: string) => void;
  emptyLabel?: string;
  /** Language / direction of the translation shown (defaults: the locale's translation, LTR). */
  lang?: string;
  dir?: "rtl" | "ltr";
}) {
  const tAudio = useTranslations("audio");
  const locale = useLocale();
  const translationLang = lang ?? getLocaleTranslation(locale).language;

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto px-2 py-1 scrollbar-thin divide-y divide-line">
        {verseKeys.length === 0 && emptyLabel ? (
          <p className="text-xs text-ink-3 font-english text-center py-8">{emptyLabel}</p>
        ) : (
          verseKeys.map((verseKey) => {
            const text = translationMap[verseKey];
            if (!text) return null;
            const isReciting = activeVerseKey === verseKey;
            return (
              <div
                key={verseKey}
                className={cn(
                  "px-2 py-3 transition-colors duration-200",
                  isReciting && "bg-accent-soft rounded-lg border-transparent"
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span dir="ltr" className="text-[11px] text-accent font-english tabular-nums">
                    {verseKey}
                  </span>
                  {onPlay && (
                    <button
                      type="button"
                      onClick={() => onPlay(verseKey)}
                      className="w-6 h-6 -me-1 rounded-md flex items-center justify-center text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
                      title={`${tAudio("playFromHere")} ${verseKey}`}
                      aria-label={`${tAudio("playFromHere")} ${verseKey}`}
                    >
                      <Play className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p
                  lang={translationLang}
                  dir={dir}
                  className={cn(
                    "text-[13px] text-ink-2 font-english leading-relaxed text-pretty text-start",
                    dir === "rtl" && "tracking-normal text-[15px] leading-loose"
                  )}
                >
                  {text}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
