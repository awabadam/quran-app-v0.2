"use client";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSettings } from "@/context/SettingsContext";
import { useReadingProgress } from "@/context/ReadingProgressContext";
import { useAudio } from "@/context/AudioContext";
import { surahs, JUZ_START } from "@/lib/surahs";
import { generateVerseShareImage } from "@/lib/shareImage";
import { getLocaleTafsir } from "@/lib/translations";
import { fetchChapterTafsir } from "@/lib/quranText";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Play,
  Search,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import VerseCount from "./VerseCount";
interface SurahViewProps {
  verses: any[];
  surahId?: string;
  pageMap?: { [key: string]: number };
  translationMap?: { [key: string]: string };
  showBismillah?: boolean;
  surahPages?: [number, number];
}

function PageBreak({ pageNumber }: { pageNumber: number }) {
  return (
    <div dir="ltr" className="w-full flex items-center justify-center my-10 select-none">
      <div className="flex items-center gap-3">
        <div className="w-8 h-px bg-gradient-to-r from-transparent to-white/[0.06]" />
        <span className="text-xs font-english text-gray-500">{pageNumber}</span>
        <div className="w-8 h-px bg-gradient-to-l from-transparent to-white/[0.06]" />
      </div>
    </div>
  );
}

// ─── Flow View ───────────────────────────────────────────────

function FlowView({
  verses,
  pageMap,
  fontSize,
  translationMap,
  surahId,
  surahName,
  arabicName,
  showBismillah = false,
}: {
  verses: any[];
  pageMap: { [key: string]: number };
  fontSize: number;
  translationMap: { [key: string]: string };
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  showBismillah?: boolean;
}) {
  const { showTranslation, autoScroll } = useSettings();
  const { activeVerseKey, isPlaying, playSurah } = useAudio();
  const t = useTranslations("surah");
  const tAudio = useTranslations("audio");
  const tSettings = useTranslations("settings");
  const [activeVerse, setActiveVerse] = useState<string | null>(null);
  const [sharingKey, setSharingKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const pages = useMemo(() => {
    const groups: { page: number; items: { verse: any; index: number }[] }[] = [];
    verses.forEach((verse: any, index: number) => {
      const page = pageMap[verse.verse_key] || 0;
      const last = groups[groups.length - 1];
      if (!last || last.page !== page) groups.push({ page, items: [{ verse, index }] });
      else last.items.push({ verse, index });
    });
    return groups;
  }, [verses, pageMap]);

  const [visibleIndex, setVisibleIndex] = useState(0);

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const sections = root.querySelectorAll<HTMLElement>("[data-flow-index]");
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!hit) return;
        const idx = Number((hit.target as HTMLElement).dataset.flowIndex);
        if (!Number.isNaN(idx)) setVisibleIndex(idx);
      },
      { root, threshold: 0.6 }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [pages.length]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const scroller = scrollerRef.current;
      if (!scroller) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "ArrowLeft") {
        e.preventDefault();
        scroller.scrollBy({ top: scroller.clientHeight, behavior: "smooth" });
      } else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "ArrowRight") {
        e.preventDefault();
        scroller.scrollBy({ top: -scroller.clientHeight, behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Smoothly scroll to the currently recited verse as audio advances (if autoScroll is enabled)
  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeVerseKey || !surahId) return;
    const [playingSurah, playingVerse] = activeVerseKey.split(":");
    if (Number(playingSurah) !== surahId) return;
    const el = document.getElementById(`verse-${playingVerse}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeVerseKey, isPlaying, surahId, autoScroll]);

  const handleShare = async (
    e: React.MouseEvent,
    verseKey: string,
    verseTextUthmani: string
  ) => {
    e.stopPropagation();
    if (sharingKey) return;
    setSharingKey(verseKey);
    try {
      const translation = translationMap[verseKey] || "";
      const blob = await generateVerseShareImage({
        verseText: verseTextUthmani,
        translation,
        surahName: surahName || "",
        arabicName: arabicName || "",
        verseKey,
      });
      const file = new File([blob], "verse.png", { type: "image/png" });
      const shareText = `${verseTextUthmani}${translation ? `\n\n\u201C${translation}\u201D` : ""}\n\n\u2014 ${surahName} ${verseKey}`;

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: shareText });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `verse-${verseKey}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        window.open(
          `https://wa.me/?text=${encodeURIComponent(shareText)}`,
          "_blank"
        );
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError")
        console.error("Share failed:", err);
    } finally {
      setSharingKey(null);
    }
  };

  const handleCopy = async (
    e: React.MouseEvent,
    verseKey: string,
    verseTextUthmani: string
  ) => {
    e.stopPropagation();
    const translation = translationMap[verseKey] || "";
    const text = `${verseTextUthmani}${translation ? `\n\n${translation}` : ""}\n\n— ${surahName} ${verseKey}`;
    await navigator.clipboard.writeText(text);
    setCopiedKey(verseKey);
    toast.success(t("copied"));
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const visibleKeys = pages[visibleIndex]?.items.map(({ verse }) => verse.verse_key) ?? [];

  return (
    <>
    <div
      ref={scrollerRef}
      className="h-full overflow-y-auto snap-y snap-mandatory overscroll-y-contain scrollbar-hide"
    >
      {pages.map((group, gi) => (
        <section
          key={`${group.page}-${gi}`}
          id={`flow-page-${group.page || gi}`}
          data-flow-index={gi}
          className="h-full snap-start overflow-y-auto scrollbar-hide"
        >
          <div className="min-h-full w-full px-6 sm:px-10 py-8 flex flex-col justify-center">
            {group.page > 0 && (
              <div className="mb-6 text-center text-[11px] font-english tabular-nums text-white/35">
                {group.page}
              </div>
            )}
            {gi === 0 && showBismillah && (
              <img src="/Bismillah.svg" alt="" className="mx-auto mb-8 h-8 invert opacity-50" />
            )}
            <div
              dir="rtl"
              className="font-Scheherazade_New text-white"
              style={{
                fontSize: `${fontSize}px`,
                lineHeight: "2.75",
                textAlign: "justify",
                textAlignLast: "right",
              }}
            >
              {group.items.map(({ verse, index }) => {
                const verseKey = verse.verse_key;
                const translation = translationMap[verseKey] || "";
                const isActive = activeVerse === verseKey;
                const isReciting = activeVerseKey === verseKey;
                const isSharing = sharingKey === verseKey;
                const isCopied = copiedKey === verseKey;

                return (
                  <span key={verseKey} id={`verse-${index + 1}`}>
                    <Popover
                      open={isActive}
                      onOpenChange={(open) => setActiveVerse(open ? verseKey : null)}
                    >
                      <PopoverTrigger asChild>
                        <span
                          className={`relative inline cursor-pointer rounded-md px-0.5 transition-colors duration-200 ${
                            isReciting ? "bg-emerald-400/10" : isActive ? "bg-white/[0.05]" : ""
                          }`}
                        >
                          <span>{verse.text_uthmani}</span>{" "}
                          <VerseCount
                            count={index + 1}
                            surahId={surahId}
                            surahName={surahName}
                            arabicName={arabicName}
                            verseText={verse.text_uthmani}
                          />{" "}
                        </span>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        sideOffset={8}
                        className="w-auto max-w-sm p-0 bg-transparent border-0 shadow-none"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div dir="ltr" className="flex flex-col gap-2">
                          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[hsl(240,6%,9%)] border border-white/10 w-fit">
                            {surahId && (
                              <>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playSurah(surahId, verseKey);
                                    setActiveVerse(null);
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-english text-emerald-300 hover:bg-white/[0.06]"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                  {tAudio("playFromHere")}
                                </button>
                                <span className="w-px h-4 bg-white/10" />
                              </>
                            )}
                            <button
                              onClick={(e) => handleShare(e, verseKey, verse.text_uthmani)}
                              disabled={isSharing}
                              className="px-3 py-1.5 rounded-lg text-xs font-english text-white/70 hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                            >
                              {t("share")}
                            </button>
                            <span className="w-px h-4 bg-white/10" />
                            <button
                              onClick={(e) => handleCopy(e, verseKey, verse.text_uthmani)}
                              className="px-3 py-1.5 rounded-lg text-xs font-english text-white/55 hover:bg-white/[0.06] hover:text-white"
                            >
                              {isCopied ? t("copied") : t("copy")}
                            </button>
                          </div>
                          {showTranslation && translation && (
                            <div className="text-sm text-white/70 font-english leading-relaxed text-left py-3 px-4 rounded-xl bg-[hsl(240,6%,9%)] border border-white/10 max-w-sm">
                              {translation}
                            </div>
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </span>
                );
              })}
            </div>
            {gi === pages.length - 1 && surahId && (
              <div className="mt-8 flex items-center justify-between font-english text-sm text-white/50">
                {surahId > 1 ? (
                  <Link href={`/${surahId - 1}`} className="hover:text-white">
                    {t("previous")}
                  </Link>
                ) : (
                  <span />
                )}
                <Link href="/" className="hover:text-white">
                  {t("allSurahs")}
                </Link>
                {surahId < 114 ? (
                  <Link href={`/${surahId + 1}`} className="hover:text-white">
                    {t("next")}
                  </Link>
                ) : (
                  <span />
                )}
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
    {showTranslation && (
      <aside className="fixed z-30 hidden xl:flex top-[4.25rem] bottom-3 end-3 w-[17rem] flex-col rounded-2xl bg-white/[0.02] border border-white/[0.06] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2 flex-shrink-0">
          <span className="text-xs font-medium text-white/70 font-english truncate">
            {tSettings("translation")}
          </span>
          <span className="text-[11px] text-white/40 font-english tabular-nums">
            {visibleKeys.length}
          </span>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-2 scrollbar-thin">
          {visibleKeys.map((verseKey) => {
            const text = translationMap[verseKey];
            if (!text) return null;
            const isReciting = activeVerseKey === verseKey;
            return (
              <div
                key={verseKey}
                className={`py-3 border-b border-white/[0.06] last:border-b-0 ${
                  isReciting ? "bg-emerald-400/[0.07] -mx-2 px-2 rounded-lg border-transparent" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] text-white/40 font-english tabular-nums">{verseKey}</span>
                  {surahId && (
                    <button
                      type="button"
                      onClick={() => playSurah(surahId, verseKey)}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-white/35 hover:text-white hover:bg-white/[0.06]"
                      aria-label={verseKey}
                    >
                      <Play className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p className="text-[13px] text-white/65 font-english leading-relaxed">{text}</p>
              </div>
            );
          })}
        </div>
      </aside>
    )}
    </>
  );
}


function LineView({
  verses,
  fontSize,
  translationMap,
  surahId,
  surahName,
  arabicName,
}: {
  verses: any[];
  fontSize: number;
  translationMap: { [key: string]: string };
  surahId?: number;
  surahName?: string;
  arabicName?: string;
}) {
  const { showTranslation, autoScroll } = useSettings();
  const { activeVerseKey, isPlaying, playSurah } = useAudio();
  const tAudio = useTranslations("audio");
  const tSettings = useTranslations("settings");
  const locale = useLocale();
  const tafsir = getLocaleTafsir(locale);
  const [tafsirMap, setTafsirMap] = useState<Record<string, string>>({});
  const [tafsirReady, setTafsirReady] = useState(false);

  useEffect(() => {
    if (!surahId) return;
    let cancel = false;
    setTafsirReady(false);
    fetchChapterTafsir(surahId, tafsir.id)
      .then((map) => {
        if (!cancel) setTafsirMap(map);
      })
      .finally(() => {
        if (!cancel) setTafsirReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [surahId, tafsir.id]);

  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeVerseKey || !surahId) return;
    const verseNo = activeVerseKey.split(":")[1];
    document.getElementById(`line-${verseNo}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeVerseKey, isPlaying, surahId, autoScroll]);

  return (
    <div>
      {verses.map((verse: any, index: number) => {
        const verseKey = verse.verse_key;
        const translation = translationMap[verseKey] || "";
        const interpretation = tafsirMap[verseKey] || "";
        const isReciting = activeVerseKey === verseKey;

        return (
          <article
            key={verseKey}
            id={`line-${index + 1}`}
            className={`py-6 border-b border-white/[0.06] ${isReciting ? "bg-emerald-400/[0.06] -mx-3 px-3 rounded-2xl border-transparent" : ""}`}
          >
            <p
              dir="rtl"
              className="font-Scheherazade_New text-right text-white leading-[2.2]"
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
              <p className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-white/60 font-english">
                {translation}
              </p>
            )}
            {interpretation && (
              <details className="mt-3 max-w-[68ch]">
                <summary className="cursor-pointer text-[12px] text-white/40 font-english">
                  {tSettings("interpretation")} · {tafsir.name}
                </summary>
                <p className="mt-2 text-[13px] leading-relaxed text-white/55 font-english whitespace-pre-line">
                  {interpretation}
                </p>
              </details>
            )}
            {surahId && (
              <button
                type="button"
                onClick={() => playSurah(surahId, verseKey)}
                className="mt-2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-white/35 hover:text-white hover:bg-white/[0.06]"
                aria-label={tAudio("playFromHere")}
                title={tAudio("playFromHere")}
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}

// ─── Mushaf Page (15-line faithful layout) ────────────────────

interface WordData {
  id: number;
  position: number;
  line_number: number;
  page_number: number;
  char_type_name: "word" | "end";
  text: string;
  verse_key: string;
  verse_number?: number;
  translation?: { text: string };
}

interface PageData {
  pageNumber: number;
  lines: Map<number, WordData[]>;
  loading: boolean;
}

function MushafPage({
  pageData,
  position,
  fontSize,
  showBismillah = false,
  surahId,
  surahName,
  arabicName,
  verseTextMap,
  activeVerseKey,
}: {
  pageData: PageData | null;
  position: "right" | "left";
  fontSize: number;
  showBismillah?: boolean;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  activeVerseKey?: string | null;
}) {
  const t = useTranslations("surah");
  const roundedClass =
    position === "right"
      ? "rounded-2xl lg:rounded-l-none lg:rounded-r-2xl"
      : "rounded-l-2xl rounded-r-none";
  const spineClass =
    position === "right"
      ? "lg:border-l border-white/[0.06] lg:shadow-[inset_16px_0_24px_-18px_rgba(0,0,0,0.85)]"
      : "border-r border-white/[0.06] shadow-[inset_-16px_0_24px_-18px_rgba(0,0,0,0.85)]";

  if (!pageData || pageData.loading) {
    return (
      <div
        className={`h-full min-h-0 bg-[hsl(240,5%,8.5%)] border border-white/[0.06] flex items-center justify-center ${roundedClass}`}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
          <span className="text-[11px] text-gray-500 font-english">
            {t("loadingPage")}
          </span>
        </div>
      </div>
    );
  }

  const { pageNumber, lines } = pageData;
  const populatedLines = Array.from({ length: 15 }, (_, i) => i + 1)
    .map((lineNum) => ({ lineNum, words: lines.get(lineNum) || [] }))
    .filter((l) => l.words.length > 0);

  const isSparsePage = populatedLines.length <= 8;
  // Scale font size conservatively so 15 lines with full Uthmani diacritics fit without clipping or scrolling
  const cappedMax = Math.min(fontSize, isSparsePage ? 30 : 23);

  return (
    <div
      className={`h-full min-h-0 bg-[hsl(240,5%,8.5%)] border border-white/[0.06] ${spineClass} flex flex-col py-3.5 px-5 sm:py-4 sm:px-7 lg:py-5 lg:px-8 ${roundedClass}`}
    >
      {/* Page number header */}
      <div className="flex items-center justify-center mb-1.5 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-px bg-gradient-to-r from-transparent to-white/[0.08]" />
          <span className="text-[11px] font-english text-gray-500 tabular-nums">
            {pageNumber}
          </span>
          <div className="w-10 h-px bg-gradient-to-l from-transparent to-white/[0.08]" />
        </div>
      </div>

      {/* Bismillah ornament when starting a surah */}
      {showBismillah && (
        <div className="flex justify-center py-1 mb-0.5 flex-shrink-0">
          <img
            src="/Bismillah.svg"
            alt="Bismillah"
            className="h-6 sm:h-7 invert opacity-85"
          />
        </div>
      )}

      {/* 15-line faithful Mushaf page — overflow-visible preserves Arabic diacritics (tashkeel) */}
      <div
        dir="rtl"
        className={`flex-1 min-h-0 flex flex-col font-Scheherazade_New text-gray-100 overflow-visible py-1 ${
          isSparsePage ? "justify-center gap-3 sm:gap-4" : "justify-between"
        }`}
        style={{
          fontSize: `clamp(12px, min(2.05vh, 3.4vw), ${cappedMax}px)`,
        }}
      >
        {populatedLines.map(({ lineNum, words }) => (
          <div
            key={lineNum}
            className={`w-full flex items-center leading-[1.65] whitespace-nowrap overflow-visible ${
              isSparsePage ? "justify-center gap-x-2 flex-wrap" : "justify-between"
            }`}
          >
            {words.map((word, wi) => {
              const isReciting = activeVerseKey === word.verse_key;
              if (word.char_type_name === "end") {
                const [wordSurahStr, wordVerseStr] = (word.verse_key || "").split(":");
                const verseNum = parseInt(wordVerseStr || "0", 10);
                const wordSurahId = parseInt(wordSurahStr || "0", 10) || surahId;
                const matchedSurah =
                  wordSurahId === surahId
                    ? { name: surahName, arabic: arabicName }
                    : surahs.find((s) => s.id === wordSurahId);
                return (
                  <span key={`${word.id}-${wi}`} className="inline-flex items-center leading-none">
                    <VerseCount
                      mark="page"
                      count={verseNum}
                      surahId={wordSurahId}
                      surahName={matchedSurah?.name}
                      arabicName={matchedSurah?.arabic}
                      verseText={verseTextMap?.[word.verse_key]}
                    />
                  </span>
                );
              }
              return (
                <span
                  key={`${word.id}-${wi}`}
                  className={`inline-block overflow-visible rounded-sm ${isReciting ? "bg-emerald-400/15" : ""}`}
                >
                  {word.text}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {/* Subtle footer ornament */}
      <div className="mt-1.5 pt-1 flex justify-center flex-shrink-0">
        <div className="w-12 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
      </div>
    </div>
  );
}

// ─── Spread View (3-pane zero-scroll Book Studio) ────────────

function SpreadView({
  surahPages,
  showBismillah = false,
  fontSize,
  surahId,
  surahName,
  arabicName,
  verseTextMap,
  translationMap = {},
  onProgress,
}: {
  surahPages: [number, number];
  showBismillah?: boolean;
  fontSize: number;
  surahId?: number;
  surahName?: string;
  arabicName?: string;
  verseTextMap?: Record<string, string>;
  translationMap?: Record<string, string>;
  onProgress?: (surahId: number, verseNumber?: number) => void;
}) {
  const t = useTranslations("surah");
  const tBrowser = useTranslations("browser");
  const tSettings = useTranslations("settings");
  const { activeVerseKey, playSurah } = useAudio();
  const [startPage, endPage] = surahPages;

  // Lock body scroll while in Book View so the viewport behaves like a real physical book
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Book Studio side rail states
  const [focusMode, setFocusMode] = useState(false);
  const [indexTab, setIndexTab] = useState<"surahs" | "juz">("surahs");
  const [indexFilter, setIndexFilter] = useState("");

  // Current spread: first visible page (right page in RTL)
  const [currentLeft, setCurrentLeft] = useState(startPage);
  const pageCache = useRef<Map<number, PageData>>(new Map());
  const touchStartX = useRef<number | null>(null);
  const [, forceUpdate] = useState(0);

  const filteredSurahs = useMemo(() => {
    const q = indexFilter.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.arabic.includes(indexFilter.trim()) ||
        String(s.id) === q
    );
  }, [indexFilter]);

  const fetchPage = useCallback(async (pageNum: number) => {
    if (pageCache.current.has(pageNum)) return;

    pageCache.current.set(pageNum, {
      pageNumber: pageNum,
      lines: new Map(),
      loading: true,
    });
    forceUpdate((n) => n + 1);

    try {
      const res = await fetch(
        `https://api.quran.com/api/v4/verses/by_page/${pageNum}?words=true&per_page=50&word_fields=text_uthmani`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const lines = new Map<number, WordData[]>();
      for (const verse of data.verses || []) {
        for (const word of verse.words || []) {
          if (word.page_number !== pageNum) continue;
          const lineNum = word.line_number;
          if (!lines.has(lineNum)) lines.set(lineNum, []);
          lines.get(lineNum)!.push({
            id: word.id,
            position: word.position,
            line_number: word.line_number,
            page_number: word.page_number,
            char_type_name: word.char_type_name,
            text: word.text,
            verse_key: verse.verse_key,
            translation: word.translation,
          });
        }
      }

      pageCache.current.set(pageNum, { pageNumber: pageNum, lines, loading: false });
      forceUpdate((n) => n + 1);
    } catch (err) {
      console.error(`Failed to fetch page ${pageNum}:`, err);
      pageCache.current.set(pageNum, {
        pageNumber: pageNum,
        lines: new Map(),
        loading: false,
      });
      forceUpdate((n) => n + 1);
    }
  }, []);

  const step = isDesktop ? 2 : 1;
  const rightPageNum = currentLeft;
  const leftPageNum =
    isDesktop && currentLeft + 1 <= endPage ? currentLeft + 1 : null;

  useEffect(() => {
    fetchPage(rightPageNum);
    if (leftPageNum) fetchPage(leftPageNum);
    if (rightPageNum - 1 >= startPage) fetchPage(rightPageNum - 1);
    if ((leftPageNum || rightPageNum) + 1 <= endPage) {
      fetchPage((leftPageNum || rightPageNum) + 1);
    }
  }, [rightPageNum, leftPageNum, fetchPage, startPage, endPage]);

  const rightPage = pageCache.current.get(rightPageNum) || null;
  const leftPage = leftPageNum ? pageCache.current.get(leftPageNum) || null : null;

  // Extract ordered unique verse keys visible on the currently open spread for the Right Translation Rail
  const visibleVerseKeys = useMemo(() => {
    const keys: string[] = [];
    const seen = new Set<string>();
    const collect = (page: PageData | null) => {
      if (!page || page.loading) return;
      for (let lineNum = 1; lineNum <= 15; lineNum++) {
        const words = page.lines.get(lineNum);
        if (!words) continue;
        for (const w of words) {
          if (w.verse_key && !seen.has(w.verse_key)) {
            seen.add(w.verse_key);
            keys.push(w.verse_key);
          }
        }
      }
    };
    collect(rightPage);
    collect(leftPage);
    return keys;
  }, [rightPage, leftPage]);

  useEffect(() => {
    if (!surahId || !onProgress || !rightPage || rightPage.loading) return;
    for (let lineNum = 1; lineNum <= 15; lineNum++) {
      const words = rightPage.lines.get(lineNum);
      if (!words) continue;
      for (const word of words) {
        const [sStr, vStr] = (word.verse_key || "").split(":");
        if (Number(sStr) === surahId && Number(vStr) > 0) {
          onProgress(surahId, Number(vStr));
          return;
        }
      }
    }
  }, [surahId, onProgress, rightPage, rightPageNum]);

  const canGoPrev = currentLeft > startPage;
  const canGoNext = leftPageNum ? leftPageNum < endPage : rightPageNum < endPage;

  const goNext = useCallback(() => {
    setCurrentLeft((p) => Math.min(p + step, endPage));
  }, [step, endPage]);

  const goPrev = useCallback(() => {
    setCurrentLeft((p) => Math.max(p - step, startPage));
  }, [step, startPage]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
        return;
      if (e.key === "ArrowRight" && canGoPrev) goPrev();
      else if (e.key === "ArrowLeft" && canGoNext) goNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canGoPrev, canGoNext, goPrev, goNext]);

  // Touch swipe navigation (RTL book: swipe right -> next page, swipe left -> previous page)
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 50) return;
    if (dx > 0 && canGoNext) goNext();
    else if (dx < 0 && canGoPrev) goPrev();
  };

  return (
    <div
      className="fixed inset-x-0 top-14 bottom-[4.25rem] md:bottom-0 z-30 overflow-hidden bg-[hsl(240,6%,7%)]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {!focusMode && (
        <aside className="fixed z-30 hidden xl:flex top-[4.25rem] bottom-3 start-3 w-[17rem] flex-col rounded-2xl bg-white/[0.02] border border-white/[0.06] overflow-hidden">
          <div className="p-3 border-b border-white/[0.06] space-y-2.5 flex-shrink-0">
            <Tabs
              value={indexTab}
              onValueChange={(v) => setIndexTab(v as "surahs" | "juz")}
            >
              <TabsList className="w-full grid grid-cols-2 bg-white/[0.03] border-white/[0.06]">
                <TabsTrigger value="surahs" className="py-1">
                  {tBrowser("surahs")}
                </TabsTrigger>
                <TabsTrigger value="juz" className="py-1">
                  {tBrowser("juz")}
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {indexTab === "surahs" && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={indexFilter}
                  onChange={(e) => setIndexFilter(e.target.value)}
                  placeholder={tBrowser("searchPlaceholder")}
                  className="h-8 ps-8 text-xs"
                />
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 scrollbar-thin">
            {indexTab === "surahs" &&
              filteredSurahs.map((chapter) => {
                const isCurrent = surahId === chapter.id;
                return (
                  <Link
                    key={chapter.id}
                    href={`/${chapter.id}`}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors group ${
                      isCurrent
                        ? "bg-white/[0.06]"
                        : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-english tabular-nums flex-shrink-0 ${
                          isCurrent
                            ? "text-white font-medium"
                            : "text-white/40 group-hover:text-white/70"
                        }`}
                      >
                        {chapter.id}
                      </span>
                      <span
                        className={`text-xs font-english truncate ${
                          isCurrent
                            ? "text-white font-medium"
                            : "text-white/70 group-hover:text-white"
                        }`}
                      >
                        {chapter.name}
                      </span>
                    </div>
                    <span
                      dir="rtl"
                      className={`font-Scheherazade_New text-sm flex-shrink-0 ${
                        isCurrent
                          ? "text-white/80"
                          : "text-white/40 group-hover:text-white/70"
                      }`}
                    >
                      {chapter.arabic}
                    </span>
                  </Link>
                );
              })}

            {indexTab === "juz" &&
              JUZ_START.map(([startS, startV], idx) => {
                const juzNum = idx + 1;
                const startSurah = surahs.find((s) => s.id === startS);
                return (
                  <Link
                    key={juzNum}
                    href={`/${startS}?verse=${startV}`}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-transparent hover:bg-white/[0.04] transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] text-white/40 font-english tabular-nums group-hover:text-white/80 flex-shrink-0">
                        {juzNum}
                      </span>
                      <span className="text-xs text-white/70 font-english group-hover:text-white truncate">
                        {tBrowser("juzNumber", { number: juzNum })}
                      </span>
                    </div>
                    {startSurah && (
                      <span className="text-[10px] text-white/40 font-english tabular-nums flex-shrink-0">
                        {startS}:{startV}
                      </span>
                    )}
                  </Link>
                );
              })}
          </div>
        </aside>
      )}

      {/* ─── Center Book Stage ─── */}
      <div className={`min-w-0 min-h-0 h-full flex flex-col items-center px-1 sm:px-2 py-2.5 ${focusMode ? "" : "xl:px-[18.5rem]"}`}>
        {/* Book + Side Edge Page-Flip Controls */}
        <div className="flex-1 min-h-0 w-full flex items-center gap-2.5">
          {/* Left-edge button (Next page in RTL book) */}
          <button
            onClick={goNext}
            disabled={!canGoNext}
            title={t("next")}
            aria-label={t("next")}
            className="hidden lg:flex w-9 h-16 rounded-xl items-center justify-center flex-shrink-0
              bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.06] hover:border-emerald-500/30
              text-gray-400 hover:text-emerald-400 transition-all
              disabled:opacity-20 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* The Mushaf Book Spread — grows to fill the space between the side rails */}
          <div className="h-full min-h-0 flex-1 min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${currentLeft}-${isDesktop ? "2" : "1"}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                dir="rtl"
                className="h-full grid grid-cols-1 lg:grid-cols-2 gap-0"
              >
                <MushafPage
                  pageData={rightPage}
                  position="right"
                  fontSize={fontSize}
                  showBismillah={showBismillah && currentLeft === startPage}
                  surahId={surahId}
                  surahName={surahName}
                  arabicName={arabicName}
                  verseTextMap={verseTextMap}
                  activeVerseKey={activeVerseKey}
                />

                {isDesktop &&
                  (leftPageNum ? (
                    <MushafPage
                      pageData={leftPage}
                      position="left"
                      fontSize={fontSize}
                      surahId={surahId}
                      surahName={surahName}
                      arabicName={arabicName}
                      verseTextMap={verseTextMap}
                      activeVerseKey={activeVerseKey}
                    />
                  ) : (
                    <div className="h-full min-h-0 rounded-l-2xl border border-white/[0.04] border-dashed bg-white/[0.01] hidden lg:block" />
                  ))}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Right-edge button (Previous page in RTL book) */}
          <button
            onClick={goPrev}
            disabled={!canGoPrev}
            title={t("previous")}
            aria-label={t("previous")}
            className="hidden lg:flex w-9 h-16 rounded-xl items-center justify-center flex-shrink-0
              bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.06] hover:border-emerald-500/30
              text-gray-400 hover:text-emerald-400 transition-all
              disabled:opacity-20 disabled:pointer-events-none"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Minimal Page Indicator + Focus Mode Toggle + Mobile Flip Buttons */}
        <div className="flex-shrink-0 flex items-center justify-center gap-4 pt-2">
          <button
            onClick={goNext}
            disabled={!canGoNext}
            className="lg:hidden inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-english
              bg-white/[0.03] border border-white/[0.06] text-gray-300 disabled:opacity-30"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {t("next")}
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.025] border border-white/[0.06]">
            <span className="text-[11px] text-gray-300 font-english tabular-nums">
              {rightPageNum}
              {leftPageNum ? ` – ${leftPageNum}` : ""}
            </span>
            <span className="text-[10px] text-gray-600 font-english tabular-nums">
              / {endPage}
            </span>
            <span className="hidden xl:inline-block w-px h-3 bg-white/[0.08]" />
            <button
              onClick={() => setFocusMode((v) => !v)}
              className="hidden xl:inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-emerald-400 font-english transition-colors"
              title={focusMode ? "Show side panels" : "Focus mode"}
            >
              {focusMode ? (
                <Minimize2 className="w-3 h-3" />
              ) : (
                <Maximize2 className="w-3 h-3" />
              )}
              <span>{focusMode ? "Panels" : "Focus"}</span>
            </button>
          </div>

          <button
            onClick={goPrev}
            disabled={!canGoPrev}
            className="lg:hidden inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-english
              bg-white/[0.03] border border-white/[0.06] text-gray-300 disabled:opacity-30"
          >
            {t("previous")}
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!focusMode && (
        <aside className="fixed z-30 hidden xl:flex top-[4.25rem] bottom-3 end-3 w-[17rem] flex-col rounded-2xl bg-white/[0.02] border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-3.5 h-3.5 text-white/40 flex-shrink-0" />
              <span className="text-xs font-medium text-white/70 font-english truncate">
                {tSettings("translation")}
              </span>
            </div>
            <span className="text-[11px] text-white/40 font-english tabular-nums">
              {visibleVerseKeys.length} {t("ayahs")}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-2 scrollbar-thin">
            {visibleVerseKeys.length === 0 ? (
              <p className="text-xs text-white/40 font-english text-center py-8">
                {t("loadingPage")}
              </p>
            ) : (
              visibleVerseKeys.map((verseKey) => {
                const text = translationMap[verseKey];
                if (!text) return null;
                const isReciting = activeVerseKey === verseKey;
                const [vSurahStr] = verseKey.split(":");
                const vSurahId = Number(vSurahStr) || surahId;

                return (
                  <div
                    key={verseKey}
                    className={`group py-3 border-b border-white/[0.06] last:border-b-0 ${
                      isReciting ? "bg-emerald-400/[0.07] -mx-2 px-2 rounded-lg border-transparent" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] text-white/40 font-english tabular-nums">
                        {verseKey}
                      </span>
                      {vSurahId && (
                        <button
                          onClick={() => playSurah(vSurahId, verseKey)}
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-white/35 hover:text-white hover:bg-white/[0.06] transition-colors"
                          title={`Play ${verseKey}`}
                          aria-label={`Play ${verseKey}`}
                        >
                          <Play className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <p className="text-[13px] text-white/65 font-english leading-relaxed">
                      {text}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

// ─── Main SurahView ──────────────────────────────────────────

export default function SurahView({
  verses,
  surahId,
  pageMap = {},
  translationMap = {},
  showBismillah = false,
  surahPages,
}: SurahViewProps) {
  const { fontSize, readingMode } = useSettings();
  const { saveProgress } = useReadingProgress();

  const surahIdNum = surahId ? parseInt(surahId) : undefined;
  const surah = surahIdNum ? surahs.find((s) => s.id === surahIdNum) : undefined;

  const verseTextMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const v of verses || []) {
      if (v.verse_key && v.text_uthmani) {
        map[v.verse_key] = v.text_uthmani;
      }
    }
    return map;
  }, [verses]);

  // Save surah on mount
  useEffect(() => {
    if (surahIdNum) {
      saveProgress(surahIdNum);
    }
  }, [surahIdNum, saveProgress]);

  // Track scroll position to save verse-level progress (debounced)
  useEffect(() => {
    if (readingMode !== "line" || !surahIdNum) return;

    let timeout: NodeJS.Timeout;
    const handleScroll = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        const viewportTop = window.scrollY + window.innerHeight * 0.3;
        let closestVerse = 1;
        for (let i = verses.length; i >= 1; i--) {
          const el = document.getElementById(`line-${i}`);
          if (el && el.offsetTop <= viewportTop) {
            closestVerse = i;
            break;
          }
        }
        saveProgress(surahIdNum, closestVerse);
      }, 1000);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [surahIdNum, readingMode, verses.length, saveProgress]);

  return (
    <>
      {readingMode === "spread" && surahPages ? (
        <SpreadView
          surahPages={surahPages}
          showBismillah={showBismillah}
          fontSize={fontSize}
          surahId={surahIdNum}
          surahName={surah?.name}
          arabicName={surah?.arabic}
          verseTextMap={verseTextMap}
          translationMap={translationMap}
          onProgress={saveProgress}
        />
      ) : readingMode === "line" ? (
        <div>
          <div className="hidden xl:block">
            <FlowIndexRail activeSurahId={surahIdNum} pinned />
          </div>
          <div className="min-w-0 w-full -mx-4 px-4 md:-mx-6 md:px-6 xl:mx-0 xl:px-[18.5rem]">
            <LineView
              verses={verses}
              fontSize={fontSize}
              translationMap={translationMap}
              surahId={surahIdNum}
              surahName={surah?.name}
              arabicName={surah?.arabic}
            />
          </div>
        </div>
      ) : (
        <div className="fixed inset-x-0 top-14 bottom-[4.25rem] md:bottom-0 z-20 overflow-hidden bg-[hsl(240,6%,7%)]">
          <div className="hidden xl:block">
            <FlowIndexRail activeSurahId={surahIdNum} pinned />
          </div>
          <div className="min-w-0 min-h-0 h-full xl:px-[18.5rem]">
            <FlowView
              verses={verses}
              pageMap={pageMap}
              fontSize={fontSize}
              translationMap={translationMap}
              surahId={surahIdNum}
              surahName={surah?.name}
              arabicName={surah?.arabic}
              showBismillah={showBismillah}
            />
          </div>
        </div>
      )}
    </>
  );
}

function FlowIndexRail({ activeSurahId, pinned = false }: { activeSurahId?: number; pinned?: boolean }) {
  const tBrowser = useTranslations("browser");
  const [tab, setTab] = useState<"surahs" | "juz">("surahs");
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.arabic.includes(filter.trim()) ||
        String(s.id) === q
    );
  }, [filter]);

  return (
    <aside className={`flex flex-col rounded-2xl bg-white/[0.02] border border-white/[0.06] overflow-hidden ${
      pinned
        ? "fixed z-30 top-[4.25rem] bottom-3 start-3 w-[17rem]"
        : "sticky top-20 h-[calc(100vh-11.5rem)] w-full max-w-[17rem]"
    }`}>
      <div className="p-3 border-b border-white/[0.06] space-y-2.5 flex-shrink-0">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "surahs" | "juz")}>
          <TabsList className="w-full grid grid-cols-2 bg-white/[0.03] border-white/[0.06]">
            <TabsTrigger value="surahs" className="py-1">
              {tBrowser("surahs")}
            </TabsTrigger>
            <TabsTrigger value="juz" className="py-1">
              {tBrowser("juz")}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "surahs" && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={tBrowser("searchPlaceholder")}
              className="h-8 ps-8 text-xs"
            />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 scrollbar-thin">
        {tab === "surahs" &&
          filtered.map((chapter) => {
            const isCurrent = activeSurahId === chapter.id;
            return (
              <Link
                key={chapter.id}
                href={`/${chapter.id}`}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors group ${
                  isCurrent
                    ? "bg-white/[0.06]"
                    : "hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-english tabular-nums flex-shrink-0 ${
                      isCurrent
                        ? "text-white font-medium"
                        : "text-white/40 group-hover:text-white/70"
                    }`}
                  >
                    {chapter.id}
                  </span>
                  <span
                    className={`text-xs font-english truncate ${
                      isCurrent
                        ? "text-white font-medium"
                        : "text-white/70 group-hover:text-white"
                    }`}
                  >
                    {chapter.name}
                  </span>
                </div>
                <span
                  dir="rtl"
                  className={`font-Scheherazade_New text-sm flex-shrink-0 ${
                    isCurrent
                      ? "text-white/80"
                      : "text-white/40 group-hover:text-white/70"
                  }`}
                >
                  {chapter.arabic}
                </span>
              </Link>
            );
          })}

        {tab === "juz" &&
          JUZ_START.map(([startS, startV], idx) => {
            const juzNum = idx + 1;
            return (
              <Link
                key={juzNum}
                href={`/${startS}?verse=${startV}`}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-transparent hover:bg-white/[0.04] transition-colors group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] text-white/40 font-english tabular-nums group-hover:text-white/80 flex-shrink-0">
                    {juzNum}
                  </span>
                  <span className="text-xs text-white/70 font-english group-hover:text-white truncate">
                    {tBrowser("juzNumber", { number: juzNum })}
                  </span>
                </div>
                <span className="text-[10px] text-white/40 font-english tabular-nums flex-shrink-0">
                  {startS}:{startV}
                </span>
              </Link>
            );
          })}
      </div>
    </aside>
  );
}
