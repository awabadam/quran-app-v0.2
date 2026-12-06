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

  return (
    <div>
      {/* Editorial Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <Tabs
            value={browseMode}
            onValueChange={(v) => setBrowseMode(v as BrowseMode)}
          >
            <TabsList>
              <TabsTrigger value="surahs">{t("surahs")}</TabsTrigger>
              <TabsTrigger value="juz">{t("juz")}</TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-xs text-white/40 font-english">
            {browseMode === "surahs" ? t("chaptersDescription") : t("partsDescription")}
          </p>
        </div>

        {browseMode === "surahs" && (
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            {/* Search */}
            <div className="relative flex-1 sm:w-[260px]">
              <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 pointer-events-none" />
              <Input
                placeholder={t("searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 ps-10"
              />
            </div>

            {/* Filter pills */}
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-white/[0.03] border border-white/[0.06] w-fit">
              {filterPills.map((pill) => (
                <button
                  key={pill.value}
                  onClick={() => setRevelationFilter(pill.value)}
                  className={`px-3 py-1.5 rounded-lg font-english text-xs transition-colors
                    ${revelationFilter === pill.value
                      ? "bg-white/[0.08] text-white font-medium"
                      : "text-white/45 hover:text-white"
                    }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Results count */}
      {browseMode === "surahs" && (searchQuery || revelationFilter !== "all") && (
        <p className="text-xs text-white/40 font-english mb-4">
          {t("surahCount", { count: filtered.length })}
        </p>
      )}

      {/* Grid */}
      {browseMode === "surahs" && (
        filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2">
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
          <div className="text-center py-20">
            <p className="text-white/40 font-english text-sm">{t("noSurahs")}</p>
            <button
              onClick={() => { setSearchQuery(""); setRevelationFilter("all"); }}
              className="mt-2 text-xs text-white/70 hover:text-white font-english transition-colors"
            >
              {t("clearFilters")}
            </button>
          </div>
        )
      )}

      {browseMode === "juz" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2">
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
  );
}
