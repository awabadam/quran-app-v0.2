"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { surahs } from "@/lib/surahs";
import { useReadingNav } from "./Navbar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";

// Accurate starting [surahId, verseNumber] for each of the 30 Juz
const JUZ_START: [number, number][] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24],
  [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1],
  [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47],
  [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

export default function SideMenu() {
  const readingNav = useReadingNav();
  const open = readingNav?.sideMenuOpen ?? false;
  const setOpen = readingNav?.setSideMenuOpen ?? (() => {});
  const [sideTab, setSideTab] = useState<"surahs" | "juz">("surahs");
  const [filter, setFilter] = useState("");
  const pathname = usePathname();
  const t = useTranslations("browser");

  const activeSurahId = useMemo(() => {
    const match = pathname.match(/^\/(\d+)$/);
    return match ? Number(match[1]) : null;
  }, [pathname]);

  const filteredSurahs = useMemo(() => {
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
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="max-w-sm">
        <SheetHeader>
          <div className="pe-8">
            <SheetTitle className="sr-only">{t("surahs")}</SheetTitle>
            <SheetDescription className="sr-only">
              Navigate between all 114 surahs and 30 juz
            </SheetDescription>
            <Tabs
              value={sideTab}
              onValueChange={(v) => setSideTab(v as "surahs" | "juz")}
            >
              <TabsList className="bg-white/[0.03] border-white/[0.06]">
                <TabsTrigger value="surahs" className="py-1">
                  {t("surahs")}
                </TabsTrigger>
                <TabsTrigger value="juz" className="py-1">
                  {t("juz")}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </SheetHeader>

        {/* Quick filter (Surahs tab) */}
        {sideTab === "surahs" && (
          <div className="px-3 pt-3 pb-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="h-9 ps-9 text-xs"
              />
            </div>
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5 scrollbar-thin">
          {sideTab === "surahs" &&
            filteredSurahs.map((chapter) => {
              const isCurrent = activeSurahId === chapter.id;
              return (
                <Link
                  key={chapter.id}
                  href={`/${chapter.id}`}
                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl transition-colors group ${
                    isCurrent
                      ? "bg-emerald-500/12 border border-emerald-500/25"
                      : "border border-transparent hover:bg-white/[0.04]"
                  }`}
                  onClick={() => setOpen(false)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-english tabular-nums flex-shrink-0 ${
                        isCurrent
                          ? "bg-emerald-500 text-gray-950 font-semibold"
                          : "bg-white/[0.04] text-gray-500 group-hover:text-emerald-400"
                      }`}
                    >
                      {chapter.id}
                    </span>
                    <span
                      className={`text-xs font-english truncate ${
                        isCurrent
                          ? "text-emerald-300 font-medium"
                          : "text-gray-300 group-hover:text-white"
                      }`}
                    >
                      {chapter.name}
                    </span>
                  </div>
                  <span
                    dir="rtl"
                    className={`font-Scheherazade_New text-base flex-shrink-0 ${
                      isCurrent
                        ? "text-emerald-200"
                        : "text-gray-400 group-hover:text-gray-200"
                    }`}
                  >
                    {chapter.arabic}
                  </span>
                </Link>
              );
            })}

          {sideTab === "juz" &&
            JUZ_START.map(([startSurahId, startVerse], idx) => {
              const juzNum = idx + 1;
              const startSurah = surahs.find((s) => s.id === startSurahId);
              return (
                <Link
                  key={juzNum}
                  href={`/${startSurahId}?verse=${startVerse}`}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-transparent hover:bg-white/[0.04] transition-colors group"
                  onClick={() => setOpen(false)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white/[0.04] flex items-center justify-center text-xs text-gray-500 font-english tabular-nums group-hover:text-emerald-400 flex-shrink-0">
                      {juzNum}
                    </span>
                    <span className="text-xs text-gray-300 font-english group-hover:text-white truncate">
                      {t("juzNumber", { number: juzNum })}
                    </span>
                  </div>
                  {startSurah && (
                    <span className="text-[11px] text-gray-500 font-english tabular-nums flex-shrink-0">
                      {startSurah.name} {startSurahId}:{startVerse}
                    </span>
                  )}
                </Link>
              );
            })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
