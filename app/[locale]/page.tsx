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
    <PageShell size="wide">
      <div className="flex flex-col gap-14 md:gap-20">
        {/* Verse of the day + a quiet utility column. On mobile, Continue
            reading comes first so a long verse never hides it. */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-6">
          <div className="lg:col-span-8 lg:row-span-2 lg:row-start-1">
            <Hero dailyVerse={dailyVerse} surahName={surahName} />
          </div>

          <div className="order-first empty:hidden lg:order-none lg:col-span-4 lg:col-start-9 lg:row-start-1">
            <FeatureCards />
          </div>

          <nav
            aria-label={tHero("quickRead")}
            className="flex flex-col lg:col-span-4 lg:col-start-9"
          >
            <div className="hidden md:flex flex-col">
              <Link
                href="/bookmarks"
                className="flex items-center gap-3 px-3 py-2 -mx-3 rounded-lg text-sm text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors duration-150 font-english"
              >
                <Bookmark className="w-4 h-4 text-ink-3" aria-hidden="true" />
                {t("bookmarks")}
              </Link>
              <Link
                href="/athkar"
                className="flex items-center gap-3 px-3 py-2 -mx-3 rounded-lg text-sm text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors duration-150 font-english"
              >
                <Heart className="w-4 h-4 text-ink-3" aria-hidden="true" />
                {t("athkar")}
              </Link>
              <div className="my-3 h-px bg-line" />
            </div>

            <h2 className="pb-2 text-xs text-ink-3 font-english">
              {tHero("quickRead")}
            </h2>
            <ul className="flex flex-col">
              {QUICK_SURAHS.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/${s.id}`}
                    className="flex items-center gap-3 px-3 py-2 -mx-3 rounded-lg hover:bg-surface-2 transition-colors duration-150"
                  >
                    <span className="w-5 shrink-0 text-xs tabular-nums text-ink-3 font-english">
                      {s.id}
                    </span>
                    <bdi className="min-w-0 flex-1 truncate text-sm text-ink-2 font-english">
                      {s.name}
                    </bdi>
                    <span
                      lang="ar"
                      dir="rtl"
                      className="font-Scheherazade_New text-lg leading-none text-ink-2"
                    >
                      {s.arabic}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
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
