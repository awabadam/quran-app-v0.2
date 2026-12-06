import Bismillah from "@/components/Bismillah";
import SideMenu from "@/components/SideMenu";
import React, { Suspense } from "react";
import SurahView from "@/components/SurahView";
import SurahHeader, { SurahFooterNav, type SurahMeta } from "@/components/SurahHeader";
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

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <SideMenu />
      <Suspense fallback={null}>
        <VerseHighlighter />
      </Suspense>

      {/* Header, Bismillah and footer nav belong to line mode; flow and
          spread are full-screen readers that draw their own. */}
      <div className="px-4 md:px-6 xl:px-[20rem]">
        <SurahHeader meta={meta} />
      </div>

      {surahMeta.chapter.bismillah_pre && (
        <div className="max-w-3xl mx-auto px-4 md:px-6 mt-2">
          <Bismillah />
        </div>
      )}

      <div className="px-4 md:px-6 mt-2 mb-12">
        <SurahView
          verses={verses}
          surahId={params.surah}
          meta={meta}
          pageMap={pageMap}
          translationMap={translationMap}
          showBismillah={surahMeta.chapter.bismillah_pre}
          surahPages={surahMeta.chapter.pages as [number, number]}
        />
      </div>

      <div className="px-4 md:px-6 xl:px-[20rem] pb-28">
        <SurahFooterNav surahId={surahNum} standalone />
      </div>
    </main>
  );
}
