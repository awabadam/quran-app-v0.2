"use client";
import { useEffect, useState, useRef } from "react";
import { useSettings } from "@/context/SettingsContext";
import { useAudio } from "@/context/AudioContext";
import { getLocaleTranslation } from "@/lib/translations";
import { fetchChapterTafsir } from "@/lib/quranText";
import { useActiveResource } from "@/lib/translationCatalog";
import { useLocale, useTranslations } from "next-intl";
import { Play } from "lucide-react";
import VerseCount from "@/components/VerseCount";
import { BismillahMark } from "@/components/Bismillah";
import { SurahIntro, SurahFooterNav, type SurahMeta } from "@/components/SurahHeader";
import { cn } from "@/lib/utils";

export function LineView({
  verses,
  fontSize,
  translationMap,
  translationLang: translationLangProp,
  translationDir = "ltr",
  surahId,
  surahName,
  arabicName,
  meta,
  showBismillah = false,
  onVisibleChange,
  onProgress,
}: {
  verses: any[];
  fontSize: number;
  translationMap: { [key: string]: string };
  /** Language / direction of translationMap (defaults: the locale's translation, LTR). */
  translationLang?: string;
  translationDir?: "rtl" | "ltr";
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  meta?: SurahMeta;
  showBismillah?: boolean;
  onVisibleChange?: (verseKeys: string[]) => void;
  onProgress?: (surahId: number, verseNumber?: number) => void;
}) {
  const { showTranslation, autoScroll } = useSettings();
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Report verses in view (for the translation panel) and save progress, from this
  // container's own scroll — the reader shell never scrolls the window.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    let timeout: ReturnType<typeof setTimeout>;
    const update = () => {
      const top = root.getBoundingClientRect().top;
      const bottom = top + root.clientHeight;
      const keys: string[] = [];
      let first = 0;
      root.querySelectorAll<HTMLElement>("article[data-verse-key]").forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (r.bottom > top && r.top < bottom) {
          keys.push(el.dataset.verseKey!);
          if (!first) first = i + 1;
        }
      });
      onVisibleChange?.(keys);
      clearTimeout(timeout);
      if (surahId && onProgress && first) timeout = setTimeout(() => onProgress(surahId, first), 1000);
    };
    update();
    root.addEventListener("scroll", update, { passive: true });
    return () => {
      clearTimeout(timeout);
      root.removeEventListener("scroll", update);
    };
  }, [verses.length, surahId, onVisibleChange, onProgress, showTranslation]);
  const { activeVerseKey, isPlaying, playSurah } = useAudio();
  const tAudio = useTranslations("audio");
  const tSettings = useTranslations("settings");
  const locale = useLocale();
  const tafsir = useActiveResource("tafsirs");
  const translationLang = translationLangProp ?? getLocaleTranslation(locale).language;
  const [tafsirMap, setTafsirMap] = useState<Record<string, string>>({});
  // The whole chapter's tafsir is large (hundreds of KB for long surahs): fetch it the
  // first time a reader opens one, not on load.
  const [wantTafsir, setWantTafsir] = useState(false);

  useEffect(() => {
    if (!surahId || !wantTafsir) return;
    let cancel = false;
    // Never leave the previous tafsir's text under the new one's name.
    setTafsirMap({});
    fetchChapterTafsir(surahId, tafsir.id)
      .then((map) => {
        if (!cancel) setTafsirMap(map);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [surahId, tafsir.id, wantTafsir]);

  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeVerseKey || !surahId) return;
    const verseNo = activeVerseKey.split(":")[1];
    document.getElementById(`line-${verseNo}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeVerseKey, isPlaying, surahId, autoScroll]);

  return (
    <div ref={scrollerRef} className="h-full overflow-y-auto scrollbar-thin">
    <div className="max-w-3xl mx-auto px-5 sm:px-10 pt-6 sm:pt-8 pb-10">
      {meta && <SurahIntro meta={meta} className="mb-6 sm:mb-8" />}
      {showBismillah && <BismillahMark className="mx-auto mb-4 h-7 sm:h-8 w-auto text-ink-2" />}
      {verses.map((verse: any, index: number) => {
        const verseKey = verse.verse_key;
        const translation = translationMap[verseKey] || "";
        const interpretation = tafsirMap[verseKey] || "";
        const isReciting = activeVerseKey === verseKey;

        return (
          <article
            key={verseKey}
            id={`line-${index + 1}`}
            data-verse-key={verseKey}
            // Off-screen verses skip layout and paint until they near the viewport
            // (Al-Baqarah is 286 of them); the size hint keeps the scrollbar steady.
            style={{ contentVisibility: "auto", containIntrinsicSize: `auto ${showTranslation ? 240 : 90}px` }}
            className={cn(
              showTranslation ? "py-6" : "py-2.5",
              "transition-colors duration-200",
              isReciting && "bg-accent-soft -mx-3 px-3 rounded-xl"
            )}
          >
            <p
              lang="ar"
              dir="rtl"
              className={cn("font-Scheherazade_New text-start text-ink", showTranslation ? "leading-[2.1] sm:leading-[2.2]" : "leading-[1.9]")}
              style={{ fontSize: `${fontSize}px` }}
            >
              {verse.text_uthmani}{" "}
              <VerseCount
                count={index + 1}
                surahId={surahId}
                surahName={surahName}
                arabicName={arabicName}
                verseText={verse.text_uthmani}
              />
            </p>
            {showTranslation && translation && (
              <p
                lang={translationLang}
                dir={translationDir}
                className={cn(
                  "mt-3 max-w-[68ch] text-[15px] leading-relaxed text-ink-2 font-english text-pretty text-start",
                  translationDir === "rtl" && "tracking-normal text-[17px] leading-loose"
                )}
              >
                {translation}
              </p>
            )}
            {surahId && (
              <details
                className="mt-3 max-w-[68ch]"
                onToggle={(e) => {
                  if ((e.currentTarget as HTMLDetailsElement).open) setWantTafsir(true);
                }}
              >
                <summary className="cursor-pointer text-[12px] text-ink-3 hover:text-ink-2 font-english transition-colors duration-150">
                  {tSettings("interpretation")}
                  {tafsir.label && <> · <bdi>{tafsir.label}</bdi></>}
                </summary>
                <p
                  dir="auto"
                  className="mt-2 text-[13px] leading-relaxed text-ink-3 font-english text-pretty text-start whitespace-pre-line"
                >
                  {interpretation || (Object.keys(tafsirMap).length > 0 ? "—" : (
                    <span aria-busy="true" className="block h-3 w-2/3 rounded bg-ink/[0.06] animate-pulse motion-reduce:animate-none" />
                  ))}
                </p>
              </details>
            )}
            {surahId && (
              <button
                type="button"
                onClick={() => playSurah(surahId, verseKey)}
                className="mt-2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
                aria-label={`${tAudio("playFromHere")} ${verseKey}`}
                title={tAudio("playFromHere")}
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            )}
          </article>
        );
      })}
      {surahId && <SurahFooterNav surahId={surahId} className="mt-10" />}
    </div>
    </div>
  );
}
