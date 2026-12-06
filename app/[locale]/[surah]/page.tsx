import SideMenu from "@/components/SideMenu";
import { Suspense } from "react";
import { preconnect, preload } from "react-dom";
import SurahView from "@/components/SurahView";
import { type SurahMeta } from "@/components/SurahHeader";
import VerseHighlighter from "./VerseHighlighter";
import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { getLocaleTranslation } from "@/lib/translations";
import { stripHtml } from "@/lib/quranText";

function parseSurahNumber(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 && num <= 114 ? num : null;
}

async function fetchChapterVerses(surahNum: number, translationId: number) {
  const verses: {
    verse_key: string;
    text_uthmani: string;
    page_number?: number;
    juz_number?: number;
    hizb_number?: number;
    rub_el_hizb_number?: number;
    translations?: { text?: string }[];
  }[] = [];
  let page = 1;

  for (let i = 0; i < 8; i++) {
    const data = await fetchJson(
      `https://api.quran.com/api/v4/verses/by_chapter/${surahNum}?translations=${translationId}&fields=text_uthmani,page_number&per_page=300&page=${page}`,
      604800
    );
    verses.push(...(data?.verses || []));
    const next = data?.pagination?.next_page;
    if (!next) break;
    page = next;
  }

  return verses;
}

async function fetchJson(url: string, revalidate?: number) {
  try {
    const res = await fetch(
      url,
      revalidate !== undefined ? { next: { revalidate } } : undefined
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function generateStaticParams() {
  return Array.from({ length: 114 }, (_, i) => ({ surah: String(i + 1) }));
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string; surah: string }>;
}) {
  const params = await props.params;
  const t = await getTranslations({ locale: params.locale, namespace: "surah" });
  const surahNum = parseSurahNumber(params.surah);
  if (!surahNum) return { title: t("notFound") };

  const surahMeta = await fetchJson(
    `https://api.quran.com/api/v4/chapters/${surahNum}?language=${params.locale === "ar" ? "ar" : params.locale === "tr" ? "tr" : "en"}`,
    604800
  );

  if (!surahMeta?.chapter) return { title: t("notFound") };

  return {
    title: t("surahTitle", { name: surahMeta.chapter.name_simple, arabic: surahMeta.chapter.name_arabic }),
    description: t("surahDescription", { name: surahMeta.chapter.name_simple, arabic: surahMeta.chapter.name_arabic, count: surahMeta.chapter.verses_count }),
  };
}

export default async function Page(props: {
  params: Promise<{ locale: string; surah: string }>;
}) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const surahNum = parseSurahNumber(params.surah);
  if (!surahNum) notFound();

  const translation = getLocaleTranslation(params.locale);
  const nameLanguage = params.locale === "tr" ? "tr" : "en";
  const [chapterVerses, surahMeta, localizedMeta] = await Promise.all([
    fetchChapterVerses(surahNum, translation.id),
    fetchJson(
      `https://api.quran.com/api/v4/chapters/${surahNum}?language=ar`,
      604800
    ),
    // The Arabic name already says it all in /ar; elsewhere show the meaning.
    params.locale === "ar"
      ? Promise.resolve(null)
      : fetchJson(
          `https://api.quran.com/api/v4/chapters/${surahNum}?language=${nameLanguage}`,
          604800
        ),
  ]);

  if (!surahMeta?.chapter || chapterVerses.length === 0) notFound();

  const meta: SurahMeta = {
    id: surahMeta.chapter.id,
    nameArabic: surahMeta.chapter.name_arabic,
    nameEnglish: surahMeta.chapter.name_simple,
    meaning: localizedMeta?.chapter?.translated_name?.name || undefined,
    versesCount: surahMeta.chapter.verses_count,
    revelationPlace: surahMeta.chapter.revelation_place,
  };

  const verses = chapterVerses.map((verse) => ({
    verse_key: verse.verse_key as string,
    text_uthmani: verse.text_uthmani as string,
    // Lines reports its position (page, juz, hizb quarter) from the verse in view.
    page_number: verse.page_number,
    juz_number: verse.juz_number,
    hizb_number: verse.hizb_number,
    rub_el_hizb_number: verse.rub_el_hizb_number,
  }));

  const pageMap: { [key: string]: number } = {};
  const translationMap: { [key: string]: string } = {};
  for (const verse of chapterVerses) {
    if (!verse.verse_key) continue;
    if (verse.page_number) pageMap[verse.verse_key] = verse.page_number;
    const raw = verse.translations?.[0]?.text || "";
    const text = stripHtml(raw).replace(/\s+/g, " ").trim();
    if (text) translationMap[verse.verse_key] = text;
  }

  // Connect to the mushaf origins while the page loads, and start the surah's first page
  // font now rather than after hydration (the default view, Pages, needs it first).
  // Both carry crossorigin: the fetches are CORS without credentials, and a preconnect
  // only gets reused by a request in the same mode.
  preconnect("https://api.quran.com", { crossOrigin: "anonymous" });
  preconnect("https://quran.com", { crossOrigin: "anonymous" });
  const firstPage = (surahMeta?.chapter?.pages as number[] | undefined)?.[0];
  if (firstPage) {
    preload(`https://quran.com/fonts/quran/hafs/v2/ttf/p${firstPage}.ttf`, {
      as: "font",
      type: "font/ttf",
      crossOrigin: "anonymous",
    });
  }

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <SideMenu />
      <Suspense fallback={null}>
        <VerseHighlighter />
      </Suspense>

      {/* The reader shell is fixed to the viewport and draws the surah
          header, Bismillah and prev/next navigation inside its reading area. */}
      <SurahView
          verses={verses}
          surahId={params.surah}
          meta={meta}
          pageMap={pageMap}
          translationMap={translationMap}
          showBismillah={surahMeta.chapter.bismillah_pre}
          surahPages={surahMeta.chapter.pages as [number, number]}
        />
    </main>
  );
}
