"use client";
import { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import ChapterCard from "./ChapterCard";
import JuzCard from "./JuzCard";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search } from "lucide-react";

interface Juz {
  id: number;
  juz_number: number;
  verse_mapping: { [chapterId: string]: string };
  verses_count: number;
}

type BrowseMode = "surahs" | "juz";

interface Chapter {
  id: number;
  name_arabic: string;
  name_simple: string;
  verses_count: number;
  revelation_place: string;
}

type RevelationFilter = "all" | "makkah" | "madinah";

export default function SurahBrowser({ chapters, juzs = [] }: { chapters: Chapter[]; juzs?: Juz[] }) {
  const t = useTranslations("browser");
  const tSurah = useTranslations("surah");
  const [searchQuery, setSearchQuery] = useState("");
  const [revelationFilter, setRevelationFilter] = useState<RevelationFilter>("all");
  const [browseMode, setBrowseMode] = useState<BrowseMode>("surahs");

  const filterPills: { label: string; value: RevelationFilter }[] = [
    { label: t("all"), value: "all" },
    { label: tSurah("meccan"), value: "makkah" },
    { label: tSurah("medinan"), value: "madinah" },
  ];

  const filtered = useMemo(() => {
    return chapters.filter((ch) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        q === "" ||
        ch.name_simple.toLowerCase().includes(q) ||
        ch.name_arabic.includes(searchQuery) ||
        ch.id.toString() === q;
      const matchesPlace =
        revelationFilter === "all" || ch.revelation_place === revelationFilter;
      return matchesSearch && matchesPlace;
    });
  }, [chapters, searchQuery, revelationFilter]);

  const getJuzSurahRange = (juz: Juz): { range: string; firstSurahId: number; firstVerse: number } => {
    const chapterIds = Object.keys(juz.verse_mapping).map(Number).sort((a, b) => a - b);
    const firstId = chapterIds[0];
    const lastId = chapterIds[chapterIds.length - 1];
    const firstName = chapters.find((c) => c.id === firstId)?.name_simple || `Surah ${firstId}`;
    const lastName = chapters.find((c) => c.id === lastId)?.name_simple || `Surah ${lastId}`;
    const firstVerseRange = juz.verse_mapping[String(firstId)];
    const firstVerse = parseInt(firstVerseRange.split("-")[0], 10);
    const range = firstId === lastId ? firstName : `${firstName} — ${lastName}`;
    return { range, firstSurahId: firstId, firstVerse };
  };

  const gridClass =
    "grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-10 xl:grid-cols-4";

  return (
    <div>
      {/* Heading row: mirrors the 8/4 split of the hero above, so the search
          and filter line up with the side column. */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-center lg:gap-x-10">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:col-span-8">
          <h2 className="sr-only">
            {browseMode === "surahs" ? t("surahs") : t("juz")}
          </h2>
          <Tabs
            value={browseMode}
            onValueChange={(v) => setBrowseMode(v as BrowseMode)}
          >
            {/* Sized to match the revelation filter's segmented control. */}
            <TabsList className="h-10 gap-0.5 rounded-lg p-0.5">
              <TabsTrigger value="surahs" className="h-full rounded-md py-0">{t("surahs")}</TabsTrigger>
              <TabsTrigger value="juz" className="h-full rounded-md py-0">{t("juz")}</TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-[13px] text-ink-3 font-english">
            {browseMode === "surahs" ? t("chaptersDescription") : t("partsDescription")}
          </p>
        </div>

        {browseMode === "surahs" && (
          <div className="flex flex-wrap items-center gap-2 lg:col-span-4">
            <div className="relative min-w-[12rem] flex-1">
              <Search
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                aria-hidden="true"
              />
              <Input
                aria-label={t("searchPlaceholder")}
                placeholder={t("searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 ps-10"
              />
            </div>

            <div className="inline-flex h-10 items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5"
            >
              {filterPills.map((pill) => {
                const active = revelationFilter === pill.value;
                return (
                  <button
                    key={pill.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRevelationFilter(pill.value)}
                    className={`h-full rounded-md px-3 text-xs font-english transition-colors duration-150 ${
                      active
                        ? "bg-surface-2 text-ink font-medium"
                        : "text-ink-3 hover:text-ink"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6">
        {/* Results count */}
        {browseMode === "surahs" && (searchQuery || revelationFilter !== "all") && (
          <p className="mb-3 text-xs tabular-nums text-ink-3 font-english" aria-live="polite">
            {t("surahCount", { count: filtered.length })}
          </p>
        )}

        {browseMode === "surahs" &&
          (filtered.length > 0 ? (
            <div className={gridClass}>
              {filtered.map((chapter) => (
                <ChapterCard
                  key={chapter.id}
                  id={chapter.id}
                  arName={chapter.name_arabic}
                  enName={chapter.name_simple}
                  verses={chapter.verses_count}
                  place={chapter.revelation_place}
                />
              ))}
            </div>
          ) : (
            <div className="border-t border-line py-16 text-center">
              <p className="text-sm text-ink-3 font-english">{t("noSurahs")}</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setRevelationFilter("all");
                }}
                className="mt-3 rounded-md text-sm text-accent hover:underline underline-offset-4 font-english"
              >
                {t("clearFilters")}
              </button>
            </div>
          ))}

        {browseMode === "juz" && (
          <div className={gridClass}>
            {juzs
              .filter((j, i, arr) => arr.findIndex((x) => x.juz_number === j.juz_number) === i)
              .sort((a, b) => a.juz_number - b.juz_number)
              .map((juz) => {
                const { range, firstSurahId, firstVerse } = getJuzSurahRange(juz);
                return (
                  <JuzCard
                    key={juz.juz_number}
                    juzNumber={juz.juz_number}
                    versesCount={juz.verses_count}
                    surahRange={range}
                    firstSurahId={firstSurahId}
                    firstVerse={firstVerse}
                  />
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
}
