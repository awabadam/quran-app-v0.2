"use client";
import { memo, useState, useMemo } from "react";
import { surahs, JUZ_START } from "@/lib/surahs";
import { useLocale, useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Memoized: the rail is 114 links and its only prop rarely changes, while the reader
    around it re-renders on every scroll / audio / settings change. */
export const FlowIndexRail = memo(function FlowIndexRail({
  activeSurahId,
}: {
  activeSurahId?: number;
}) {
  const tBrowser = useTranslations("browser");
  const isArabic = useLocale() === "ar";
  const router = useRouter();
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

  const itemClass = (isCurrent: boolean) =>
    cn(
      "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg transition-colors duration-150 group",
      isCurrent ? "bg-accent-soft" : "hover:bg-ink/5"
    );

  return (
    <aside className="h-full flex flex-col overflow-hidden">
      <div className="pb-3 space-y-2.5 flex-shrink-0">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "surahs" | "juz")}>
          <TabsList className="w-full grid grid-cols-2 border-0 bg-ink/[0.04]">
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
            <Search className="w-3.5 h-3.5 text-ink-3 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={tBrowser("searchPlaceholder")}
              aria-label={tBrowser("searchPlaceholder")}
              className="h-8 ps-8 text-xs bg-ink/[0.04] border-transparent shadow-none focus-visible:border-line"
            />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-0 py-1 space-y-0.5 scrollbar-thin">
        {tab === "surahs" &&
          filtered.map((chapter) => {
            const isCurrent = activeSurahId === chapter.id;
            return (
              <Link
                key={chapter.id}
                href={`/${chapter.id}`}
                // No viewport prefetch (36 full surah payloads on a cold load); warm on intent.
                prefetch={false}
                onMouseEnter={() => router.prefetch(`/${chapter.id}`)}
                onFocus={() => router.prefetch(`/${chapter.id}`)}
                aria-current={isCurrent ? "page" : undefined}
                className={itemClass(isCurrent)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "w-6 text-center text-[11px] font-english tabular-nums flex-shrink-0",
                      isCurrent ? "text-accent font-medium" : "text-ink-3"
                    )}
                  >
                    {chapter.id}
                  </span>
                  {!isArabic && (
                    <span
                      dir="ltr"
                      className={cn(
                        "text-xs font-english truncate transition-colors duration-150",
                        isCurrent ? "text-ink font-medium" : "text-ink-2 group-hover:text-ink"
                      )}
                    >
                      {chapter.name}
                    </span>
                  )}
                </div>
                <span
                  lang="ar"
                  dir="rtl"
                  className={cn(
                    "font-Scheherazade_New text-sm flex-shrink-0 transition-colors duration-150",
                    isCurrent ? "text-ink" : "text-ink-3 group-hover:text-ink-2"
                  )}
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
              <Link key={juzNum} href={`/${startS}?verse=${startV}`} prefetch={false} className={itemClass(false)}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 text-center text-[11px] text-ink-3 font-english tabular-nums flex-shrink-0">
                    {juzNum}
                  </span>
                  <span className="text-xs text-ink-2 font-english group-hover:text-ink truncate transition-colors duration-150">
                    {tBrowser("juzNumber", { number: juzNum })}
                  </span>
                </div>
                <span dir="ltr" className="text-[11px] text-ink-3 font-english tabular-nums flex-shrink-0">
                  {startS}:{startV}
                </span>
              </Link>
            );
          })}
      </div>
    </aside>
  );
});
