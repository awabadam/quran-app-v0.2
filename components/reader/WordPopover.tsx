"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Play, Volume2 } from "lucide-react";
import { useAudio } from "@/context/AudioContext";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { WordData } from "./mushaf";
import { VerseShareButtons } from "./VerseShareButtons";

export interface WordSelection {
  word: WordData;
  rect: DOMRect;
}

const WBW_AUDIO = "https://audio.qurancdn.com/";

// One element for every word, so a quick second tap cuts the first word off.
let wordAudio: HTMLAudioElement | null = null;

function useWordAudio() {
  const [playingId, setPlayingId] = useState<number | null>(null);
  useEffect(() => () => wordAudio?.pause(), []);
  const play = (word: WordData) => {
    if (!word.audio_url) return;
    wordAudio ??= new Audio();
    const audio = wordAudio;
    audio.pause();
    audio.src = WBW_AUDIO + word.audio_url;
    audio.onended = audio.onerror = () => setPlayingId(null);
    setPlayingId(word.id);
    audio.play().catch(() => setPlayingId(null));
  };
  return { playingId, play };
}

/**
 * Tap a mushaf word: its meaning, transliteration and sound, then the actions for its verse.
 * Anchored to the tapped word; shared by Pages and Book.
 */
export function WordPopover({
  selection,
  onClose,
  surahName,
  arabicName,
  verseTextMap,
  translationMap,
  translationLang,
  showTranslation = true,
}: {
  selection: WordSelection | null;
  onClose: () => void;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  translationMap?: Record<string, string>;
  translationLang?: string;
  showTranslation?: boolean;
}) {
  const t = useTranslations("surah");
  const tAudio = useTranslations("audio");
  const tMushaf = useTranslations("mushaf");
  const { playSurah, isPlaying, togglePlay } = useAudio();
  const { playingId, play } = useWordAudio();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const word = selection?.word;
  const verseKey = word?.verse_key ?? null;
  const surahId = verseKey ? Number(verseKey.split(":")[0]) : undefined;
  const verseText = verseKey ? verseTextMap?.[verseKey] : undefined;
  const translation = verseKey ? translationMap?.[verseKey] || "" : "";
  const gloss = word?.translation?.text;
  const translit = word?.transliteration?.text;

  const handleCopy = async (key: string) => {
    const text = `${verseText || ""}${translation ? `\n\n${translation}` : ""}\n\n— ${surahName || ""} ${key}`;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(t("copied"));
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const rect = selection?.rect;
  return (
    <Popover open={!!selection} onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor asChild>
        <span
          aria-hidden="true"
          className="fixed pointer-events-none"
          style={
            rect
              ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
              : { left: 0, top: 0 }
          }
        />
      </PopoverAnchor>
      <PopoverContent
        align="center"
        sideOffset={8}
        collisionPadding={12}
        className="w-auto max-w-sm p-0 bg-transparent border-0 shadow-none"
      >
        {word && verseKey && (
          <div dir="ltr" className="flex flex-col gap-2">
            {(gloss || translit || word.audio_url) && (
              <div className="flex items-center gap-3 py-2.5 ps-4 pe-2 rounded-xl bg-surface border border-line shadow-pop w-fit max-w-sm">
                <div className="min-w-0 flex flex-col gap-0.5">
                  {gloss && <p className="text-sm text-ink font-english leading-snug text-pretty">{gloss}</p>}
                  {translit && <p className="text-xs text-ink-3 font-english italic leading-snug">{translit}</p>}
                </div>
                {word.audio_url && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlaying) togglePlay();
                      play(word);
                    }}
                    aria-label={tMushaf("playWord")}
                    title={tMushaf("playWord")}
                    className={cn(
                      "shrink-0 size-9 rounded-lg flex items-center justify-center transition-colors duration-150",
                      playingId === word.id ? "text-accent bg-accent-soft" : "text-ink-2 hover:text-ink hover:bg-ink/5"
                    )}
                  >
                    <Volume2 className="size-4" />
                  </button>
                )}
              </div>
            )}

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface border border-line shadow-pop w-fit">
              <span className="px-2 text-[11px] text-ink-3 font-english tabular-nums">{verseKey}</span>
              <span className="w-px h-4 bg-line" />
              {surahId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      playSurah(surahId, verseKey);
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-english text-accent hover:bg-ink/5 transition-colors duration-150"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {tAudio("playFromHere")}
                  </button>
                  <span className="w-px h-4 bg-line" />
                </>
              )}
              {verseText && (
                <>
                  <VerseShareButtons
                    verseKey={verseKey}
                    verseText={verseText}
                    translation={translation}
                    surahName={surahName || ""}
                    arabicName={arabicName || ""}
                  />
                  <span className="w-px h-4 bg-line" />
                  <button
                    type="button"
                    onClick={() => handleCopy(verseKey)}
                    className="px-3 py-1.5 rounded-lg text-xs font-english text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors duration-150"
                  >
                    {copiedKey === verseKey ? t("copied") : t("copy")}
                  </button>
                </>
              )}
            </div>

            {showTranslation && translation && (
              <p
                lang={translationLang}
                dir="auto"
                className="text-sm text-ink-2 font-english leading-relaxed text-pretty text-start py-3 px-4 rounded-xl bg-surface border border-line shadow-pop max-w-sm">
                {translation}
              </p>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
