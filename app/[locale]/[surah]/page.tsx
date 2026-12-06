import Bismillah from "@/components/Bismillah";
import SideMenu from "@/components/SideMenu";
import { Link } from "@/i18n/navigation";
import React, { Suspense } from "react";
import SurahView from "@/components/SurahView";
import SurahHeader from "@/components/SurahHeader";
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

  const t = await getTranslations("surah");
  const translation = getLocaleTranslation(params.locale);
  const [chapterVerses, surahMeta] = await Promise.all([
    fetchChapterVerses(surahNum, translation.id),
    fetchJson(
      `https://api.quran.com/api/v4/chapters/${surahNum}?language=ar`,
      604800
    ),
  ]);

  if (!surahMeta?.chapter || chapterVerses.length === 0) notFound();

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

      {/* Header — always constrained */}
      <div className="px-4 md:px-6">
        <SurahHeader
          id={surahMeta.chapter.id}
          nameArabic={surahMeta.chapter.name_arabic}
          nameEnglish={surahMeta.chapter.name_simple}
          versesCount={surahMeta.chapter.verses_count}
          revelationPlace={surahMeta.chapter.revelation_place}
        />
      </div>

      {/* Bismillah — constrained */}
      {surahMeta.chapter.bismillah_pre && (
        <div className="max-w-3xl mx-auto px-4 md:px-6 mt-2">
          <Bismillah />
        </div>
      )}

      {/*
        SurahView handles its own width:
        - Flow view: narrow column (max-w-3xl) for comfortable reading
        - Spread view: wide (max-w-7xl) for two-page mushaf layout
        The component itself wraps content in the appropriate container.
      */}
      <div className="px-4 md:px-6 mt-2 mb-12">
        <SurahView
          verses={verses}
          surahId={params.surah}
          pageMap={pageMap}
          translationMap={translationMap}
          showBismillah={surahMeta.chapter.bismillah_pre}
          surahPages={surahMeta.chapter.pages as [number, number]}
        />
      </div>

      {/* Navigation — constrained */}
      <div className="px-4 md:px-6">
        <div className="border-t border-white/[0.04] pt-10 pb-8">
          <div className="flex justify-between items-center font-english">
            {surahNum > 1 ? (
              <Link
                href={`/${surahNum - 1}`}
                className="group flex items-center gap-2 px-5 py-2.5 rounded-full
                  bg-white/[0.03] border border-white/[0.05]
                  hover:bg-white/[0.06] hover:border-white/[0.08]
                  text-white/55 hover:text-white
                  transition-all duration-200"
              >
                <svg className="w-4 h-4 rotate-180 group-hover:-translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                {t("previous")}
              </Link>
            ) : <div />}

            <Link
              href="/"
              className="text-sm text-white/45 hover:text-white transition-colors"
            >
              {t("allSurahs")}
            </Link>

            {surahNum < 114 ? (
              <Link
                href={`/${surahNum + 1}`}
                className="group flex items-center gap-2 px-5 py-2.5 rounded-full
                  bg-white/[0.03] border border-white/[0.05]
                  hover:bg-white/[0.06] hover:border-white/[0.08]
                  text-white/55 hover:text-white
                  transition-all duration-200"
              >
                {t("next")}
                <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ) : <div />}
          </div>
        </div>
      </div>
    </main>
  );
}
