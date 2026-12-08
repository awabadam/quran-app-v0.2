import Hero from "@/components/Hero";
import ContinueReading from "@/components/ContinueReading";
import SurahBrowser from "@/components/SurahBrowser";
import { setRequestLocale } from "next-intl/server";
import { getLocaleTranslation } from "@/lib/translations";
import { PageShell } from "@/components/PageShell";
import { surahs, surahLabel } from "@/lib/surahs";

async function fetchJson(url: string, revalidate: number) {
  try {
    const res = await fetch(url, { next: { revalidate } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const translation = getLocaleTranslation(locale);

  const [chaptersData, verseData, juzData] = await Promise.all([
    fetchJson(
      `https://api.quran.com/api/v4/chapters?language=${translation.language}`,
      3600
    ),
    fetchJson(
      `https://api.quran.com/api/v4/verses/random?language=${translation.language}&translations=${translation.id}&fields=text_uthmani,chapter_id,verse_number,verse_key`,
      86400
    ),
    fetchJson("https://api.quran.com/api/v4/juzs", 86400),
  ]);

  const dailyVerse = verseData?.verse;
  const dailySurah = dailyVerse
    ? surahs.find((s) => s.id === dailyVerse.chapter_id)
    : undefined;
  const surahName = dailySurah ? surahLabel(dailySurah, locale) : undefined;

  return (
    <PageShell size="wide">
      <div className="flex flex-col gap-10 md:gap-16">
        {/* Where to pick up first (continue, or start at Al-Fatihah), with
            the verse of the day as a quieter companion. */}
        <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-x-12">
          <div className="lg:col-span-7">
            <ContinueReading />
          </div>
          <div className="lg:col-span-5">
            <Hero dailyVerse={dailyVerse} surahName={surahName} />
          </div>
        </section>

        <section id="surahs" className="scroll-mt-24">
          <SurahBrowser
            chapters={chaptersData?.chapters ?? []}
            juzs={juzData?.juzs ?? []}
          />
        </section>
      </div>
    </PageShell>
  );
}
