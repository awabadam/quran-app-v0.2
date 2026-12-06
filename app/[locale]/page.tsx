import Hero from "@/components/Hero";
import FeatureCards from "@/components/FeatureCards";
import SurahBrowser from "@/components/SurahBrowser";
import { Link } from "@/i18n/navigation";
import { Bookmark, Heart } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getLocaleTranslation } from "@/lib/translations";
import { PageShell } from "@/components/PageShell";

const QUICK_SURAHS = [
  { id: 18, name: "Al-Kahf", arabic: "الكهف" },
  { id: 36, name: "Ya-Sin", arabic: "يس" },
  { id: 55, name: "Ar-Rahman", arabic: "الرحمن" },
  { id: 67, name: "Al-Mulk", arabic: "الملك" },
];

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
  const t = await getTranslations("nav");
  const tHero = await getTranslations("hero");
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
  const surahName = dailyVerse
    ? chaptersData?.chapters?.find((ch: any) => ch.id === dailyVerse.chapter_id)
        ?.name_simple
    : undefined;

  return (
    <PageShell size="wide" className="space-y-10 md:space-y-12">
      {/* Editorial Top Grid: Verse of the Day (8 cols) + Utility Rail (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 flex flex-col">
          <Hero dailyVerse={dailyVerse} surahName={surahName} />
        </div>

        <aside className="lg:col-span-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] p-2 flex flex-col">
          <FeatureCards />

          <Link
            href="/bookmarks"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.04] transition-colors"
          >
            <Bookmark className="w-3.5 h-3.5 text-white/40" />
            <span className="text-sm text-white/70 font-english">{t("bookmarks")}</span>
          </Link>
          <Link
            href="/athkar"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.04] transition-colors"
          >
            <Heart className="w-3.5 h-3.5 text-white/40" />
            <span className="text-sm text-white/70 font-english">{t("athkar")}</span>
          </Link>

          <div className="mx-3 my-2 h-px bg-white/[0.06]" />

          <p className="px-3 pt-1 pb-1.5 text-xs text-white/45 font-english">
            {tHero("quickRead")}
          </p>
          {QUICK_SURAHS.map((s) => (
            <Link
              key={s.id}
              href={`/${s.id}`}
              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl hover:bg-white/[0.04] transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 text-center text-[11px] tabular-nums text-white/40 font-english">
                  {s.id}
                </span>
                <span className="text-sm text-white/70 font-english truncate">{s.name}</span>
              </span>
              <span dir="rtl" className="font-Scheherazade_New text-base text-white/55">
                {s.arabic}
              </span>
            </Link>
          ))}
        </aside>
      </section>

      {/* Surah / Juz Browser */}
      <section id="surahs">
        <SurahBrowser
          chapters={chaptersData?.chapters ?? []}
          juzs={juzData?.juzs ?? []}
        />
      </section>
    </PageShell>
  );
}
