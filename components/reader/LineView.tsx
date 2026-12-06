"use client";
import { memo, useEffect, useState, useRef } from "react";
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

/** Memoized: SurahView re-renders whenever the visible verses change (every few
    scroll steps), and every prop here is stable across those renders. */
export const LineView = memo(function LineView({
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
  // container's own scroll — the reader shell never scrolls the window. An
  // IntersectionObserver keeps the visible set, so scrolling does no layout reads.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const articles = Array.from(root.querySelectorAll<HTMLElement>("article[data-verse-key]"));
    const indexOf = new Map<Element, number>(articles.map((el, i) => [el, i]));
    const visible = new Set<number>();
    let timeout: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const i = indexOf.get(entry.target);
          if (i === undefined) continue;
          if (entry.isIntersecting) visible.add(i);
          else visible.delete(i);
        }
        const order = Array.from(visible).sort((a, b) => a - b);
        onVisibleChange?.(order.map((i) => articles[i].dataset.verseKey!));
        clearTimeout(timeout);
        const first = order.length ? order[0] + 1 : 0;
        if (surahId && onProgress && first) timeout = setTimeout(() => onProgress(surahId, first), 1000);
      },
      { root, rootMargin: "0px" },
    );
    articles.forEach((el) => io.observe(el));
    return () => {
      clearTimeout(timeout);
      io.disconnect();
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
});
