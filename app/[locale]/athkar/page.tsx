"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import { AnimatePresence } from "framer-motion";
import StreakBanner from "@/components/StreakBanner";
import { PageShell, PageHeader } from "@/components/PageShell";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import AthkarAnalytics from "@/components/athkar/AthkarAnalytics";
import AthkarOverview from "@/components/athkar/AthkarOverview";
import RecitationFlow from "@/components/athkar/RecitationFlow";
import { initialCategory, rememberCategory, rememberLastUsed } from "@/components/athkar/categoryChoice";
import { getStreakData, getTodayKey, markCategoryCompleted, type StreakData } from "@/lib/streaks";
import {
  ATHKAR_BY_CATEGORY,
  ATHKAR_CATEGORIES,
  loadTodayCounts,
  loadHistory,
  persistDay,
  progressKey,
  type AthkarCategory,
  type Counts,
  type History,
} from "@/lib/athkarProgress";

const DEFAULT_STREAK: StreakData = {
  currentStreak: 0,
  longestStreak: 0,
  completionLog: {},
};

const CATEGORY_KEYS = [...ATHKAR_CATEGORIES] as string[];

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

const isCategoryDone = (category: AthkarCategory, counts: Counts) =>
  ATHKAR_BY_CATEGORY[category].every((w) => (counts[progressKey(category, w.id)] || 0) >= w.count);

export default function AthkarPage() {
  const t = useTranslations("athkar");
  const locale = useLocale();
  const isArabicUI = locale === "ar";
  const [category, setCategory] = useState<AthkarCategory>("morning");
  const [flow, setFlow] = useState<{ category: AthkarCategory; index: number; key: number } | null>(null);
  const [view, setView] = useState<"today" | "progress">("today");
  const [counts, setCounts] = useState<Counts>({});
  const [history, setHistory] = useState<History>({});
  // The day the in-memory counts belong to; a tap after midnight starts fresh.
  const dateRef = useRef("");
  const [streakData, setStreakData] = useState<StreakData>(DEFAULT_STREAK);
  const hydratedRef = useRef(false);
  const [countsLoaded, setCountsLoaded] = useState(false);
  const completedCategoriesRef = useRef<Set<string>>(new Set());

  // True (and the day switched over) when the in-memory counts belong to an earlier day.
  const rollOver = useCallback(() => {
    const today = getTodayKey();
    if (dateRef.current === today) return false;
    dateRef.current = today;
    completedCategoriesRef.current.clear();
    return true;
  }, []);

  const handleCountChange = useCallback((cat: string, id: number, newCount: number, maxCount?: number) => {
    const rolledOver = rollOver();
    if (rolledOver) newCount = Math.min(newCount, 1);
    setCounts(prev => {
      const next = rolledOver ? {} : { ...prev };
      const key = progressKey(cat, id);
      if (newCount > 0) next[key] = newCount;
      else delete next[key];
      return next;
    });
    if (newCount === 0) return;
    if (maxCount && newCount >= maxCount) {
      vibrate([50, 30, 100]);
    } else {
      vibrate(15);
    }
  }, [rollOver]);

  // A category finished today feeds the streak.
  useEffect(() => {
    if (!hydratedRef.current) return;
    for (const cat of ATHKAR_CATEGORIES) {
      const allDone = isCategoryDone(cat, counts);
      if (allDone && !completedCategoriesRef.current.has(cat)) {
        completedCategoriesRef.current.add(cat);
        setStreakData(markCategoryCompleted(cat));
      } else if (!allDone) {
        completedCategoriesRef.current.delete(cat);
      }
    }
  }, [counts]);

  useEffect(() => {
    const initialCounts = loadTodayCounts();
    dateRef.current = getTodayKey();
    setCounts(initialCounts);
    setHistory(loadHistory());
    setStreakData(getStreakData());
    // Time of day (or this session's choice) picks the category; clock and
    // storage are only read here, after hydration.
    setCategory(initialCategory());
    for (const cat of ATHKAR_CATEGORIES) {
      if (isCategoryDone(cat, initialCounts)) completedCategoriesRef.current.add(cat);
    }
    hydratedRef.current = true;
    setCountsLoaded(true);
  }, []);

  // A tab left open overnight starts the new day empty when it comes back.
  useEffect(() => {
    if (!countsLoaded) return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && rollOver()) setCounts({});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [countsLoaded, rollOver]);

  // Persist only once the loaded counts are in state (a ref here let a dev
  // StrictMode effect replay overwrite storage with the initial {}).
  useEffect(() => {
    if (!countsLoaded) return;
    persistDay(dateRef.current, counts);
    setHistory(loadHistory());
  }, [counts, countsLoaded]);

  const chooseCategory = (cat: AthkarCategory) => {
    setCategory(cat);
    rememberCategory(cat);
  };

  const openFlow = (index: number) => {
    rememberLastUsed(category);
    setFlow({ category, index, key: Date.now() });
  };

  const closeFlow = useCallback(() => setFlow(null), []);

  const resetCategory = (cat: AthkarCategory) => {
    if (rollOver()) {
      setCounts({});
      return;
    }
    const keys = ATHKAR_BY_CATEGORY[cat].map(w => progressKey(cat, w.id));
    setCounts(prev => {
      const next = { ...prev };
      keys.forEach(k => delete next[k]);
      return next;
    });
  };

  const doneIn = (cat: AthkarCategory) =>
    ATHKAR_BY_CATEGORY[cat].filter(w => (counts[progressKey(cat, w.id)] || 0) >= w.count).length;

  const streakLine = streakData.currentStreak > 0 ? t("streakCount", { count: streakData.currentStreak }) : undefined;

  return (
    <PageShell size="wide">
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title={t("title")}
          action={
            countsLoaded ? (
              <StreakBanner streakData={streakData} categories={CATEGORY_KEYS} className="hidden md:flex" />
            ) : undefined
          }
          className="mb-4 md:mb-8"
        />
        {countsLoaded && (
          <StreakBanner
            streakData={streakData}
            categories={CATEGORY_KEYS}
            className="mb-6 justify-between md:hidden [&>div]:text-start"
          />
        )}

        <Tabs value={view} onValueChange={(v) => setView(v as "today" | "progress")}>
          {/* Today / Progress — quieter than the category control below */}
          <TabsList
            aria-label={t("viewLabel")}
            className="mb-6 flex w-full justify-start gap-6 rounded-none border-0 border-b border-line bg-transparent p-0"
          >
            {(["today", "progress"] as const).map((v) => (
              <TabsTrigger
                key={v}
                value={v}
                className="-mb-px rounded-none border-b-2 border-transparent px-0 py-2.5 text-sm font-normal
                  text-ink-3 hover:text-ink data-[state=active]:border-ink data-[state=active]:bg-transparent
                  data-[state=active]:text-ink focus-visible:ring-0"
              >
                {v === "today" ? t("viewToday") : t("viewProgress")}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="progress">
            {countsLoaded && (
              <AthkarAnalytics
                counts={counts}
                history={history}
                streakData={streakData}
                onOpenCategory={(cat) => {
                  chooseCategory(cat);
                  setView("today");
                }}
              />
            )}
          </TabsContent>

          <TabsContent value="today">
            {/* Held until storage and the clock are read, so nothing jumps. */}
            {countsLoaded ? (
              <Tabs
                value={category}
                onValueChange={(val) => chooseCategory(val as AthkarCategory)}
                className="flex flex-col gap-8"
              >
                {/* Four equal columns on phones (label over count), a row from sm up */}
                <TabsList className="grid w-full grid-cols-4 gap-1 border-0 bg-transparent p-0 backdrop-blur-none sm:inline-flex sm:w-auto sm:self-start">
                  {ATHKAR_CATEGORIES.map((cat) => {
                    const done = doneIn(cat);
                    const total = ATHKAR_BY_CATEGORY[cat].length;
                    return (
                      <TabsTrigger
                        key={cat}
                        value={cat}
                        className="min-w-0 flex-col gap-0.5 rounded-lg px-1 py-2 text-center text-[13px] leading-tight font-normal whitespace-normal
                          text-ink-3 hover:bg-ink/[0.04] hover:text-ink
                          data-[state=active]:bg-ink/[0.06] data-[state=active]:text-ink focus-visible:ring-0
                          sm:flex-row sm:gap-2 sm:px-3.5 sm:whitespace-nowrap"
                      >
                        <span>{t(cat)}</span>
                        <span
                          dir="ltr"
                          className={`text-[11px] tabular-nums ${done === total ? "text-accent" : "text-ink-4"}`}
                        >
                          {done}/{total}
                        </span>
                      </TabsTrigger>
                    );
                  })}
                </TabsList>

                {ATHKAR_CATEGORIES.map((cat) => (
                  <TabsContent key={cat} value={cat}>
                    <AthkarOverview
                      category={cat}
                      items={ATHKAR_BY_CATEGORY[cat]}
                      counts={counts}
                      isArabicUI={isArabicUI}
                      onOpen={openFlow}
                      onResetAll={() => resetCategory(cat)}
                    />
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              <div className="min-h-[60vh]" aria-busy="true" />
            )}
          </TabsContent>
        </Tabs>
      </div>

      <AnimatePresence>
        {flow && (
          <RecitationFlow
            key={flow.key}
            category={flow.category}
            items={ATHKAR_BY_CATEGORY[flow.category]}
            counts={counts}
            initialIndex={flow.index}
            isArabicUI={isArabicUI}
            streakLine={streakLine}
            onCount={(id, next, max) => handleCountChange(flow.category, id, next, max)}
            onClose={closeFlow}
          />
        )}
      </AnimatePresence>
    </PageShell>
  );
}
