"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import StreakBanner from "@/components/StreakBanner";
import { PageShell, PageHeader } from "@/components/PageShell";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import AthkarAnalytics from "@/components/athkar/AthkarAnalytics";
import { getStreakData, getTodayKey, markCategoryCompleted, type StreakData } from "@/lib/streaks";
import {
  ATHKAR_BY_CATEGORY,
  loadTodayCounts,
  loadHistory,
  persistDay,
  progressKey,
  type Counts,
  type History,
} from "@/lib/athkarProgress";

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const DEFAULT_STREAK: StreakData = {
  currentStreak: 0,
  longestStreak: 0,
  completionLog: {},
};

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

export default function AthkarPage() {
  const t = useTranslations("athkar");
  const locale = useLocale();
  const isArabicUI = locale === "ar";
  const reduceMotion = useReducedMotion();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedThikr, setSelectedThikr] = useState<any>(null);
  const [view, setView] = useState<"today" | "progress">("today");
  const [counts, setCounts] = useState<Counts>({});
  const [history, setHistory] = useState<History>({});
  // The day the in-memory counts belong to; a tap after midnight starts fresh.
  const dateRef = useRef("");
  const [streakData, setStreakData] = useState<StreakData>(DEFAULT_STREAK);
  const hydratedRef = useRef(false);
  const [countsLoaded, setCountsLoaded] = useState(false);
  const completedCategoriesRef = useRef<Set<string>>(new Set());


  const tabs = [
    {
      title: t("morning"),
      key: "morning",
      data: ATHKAR_BY_CATEGORY.morning,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
          />
        </svg>
      ),
    },
    {
      title: t("evening"),
      key: "evening",
      data: ATHKAR_BY_CATEGORY.evening,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
          />
        </svg>
      ),
    },
    {
      title: t("sleep"),
      key: "sleep",
      data: ATHKAR_BY_CATEGORY.sleep,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
          />
        </svg>
      ),
    },
    {
      title: t("prayer"),
      key: "prayer",
      data: ATHKAR_BY_CATEGORY.prayer,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z"
          />
        </svg>
      ),
    },
  ];

  const getCount = (category: string, id: number) => counts[progressKey(category, id)] || 0;
  const isCompleted = (category: string, id: number, maxCount: number) => getCount(category, id) >= maxCount;

  // True (and the day switched over) when the in-memory counts belong to an earlier day.
  const rollOver = useCallback(() => {
    const today = getTodayKey();
    if (dateRef.current === today) return false;
    dateRef.current = today;
    completedCategoriesRef.current.clear();
    return true;
  }, []);

  const handleCountChange = useCallback((category: string, id: number, newCount: number, maxCount?: number) => {
    const rolledOver = rollOver();
    if (rolledOver) newCount = Math.min(newCount, 1);
    setCounts(prev => {
      const next = rolledOver ? {} : { ...prev };
      const key = progressKey(category, id);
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

  const getNextThikr = useCallback((category: string, currentId: number) => {
    const list = tabs.find(tab => tab.key === category)?.data ?? [];
    const currentIdx = list.findIndex(w => w.id === currentId);
    for (let i = currentIdx + 1; i < list.length; i++) {
      const w = list[i];
      if (!isCompleted(category, w.id, w.count)) return w;
    }
    for (let i = 0; i < currentIdx; i++) {
      const w = list[i];
      if (!isCompleted(category, w.id, w.count)) return w;
    }
    return null;
  }, [counts]);

  const getCompletedCount = (tab: { key: string; data: { id: number; count: number }[] }) => {
    return tab.data.filter(wird => isCompleted(tab.key, wird.id, wird.count)).length;
  };

  const categoryKeys = tabs.map((tab) => tab.key);

  useEffect(() => {
    if (!hydratedRef.current) return;
    for (const tab of tabs) {
      const allDone = tab.data.every(wird => isCompleted(tab.key, wird.id, wird.count));
      if (allDone && !completedCategoriesRef.current.has(tab.key)) {
        completedCategoriesRef.current.add(tab.key);
        const updated = markCategoryCompleted(tab.key);
        setStreakData(updated);
      } else if (!allDone) {
        completedCategoriesRef.current.delete(tab.key);
      }
    }
  }, [counts]);

  useEffect(() => {
    const initialCounts = loadTodayCounts();
    dateRef.current = getTodayKey();
    setCounts(initialCounts);
    setHistory(loadHistory());
    setStreakData(getStreakData());
    for (const tab of tabs) {
      const allDone = tab.data.every(wird => (initialCounts[progressKey(tab.key, wird.id)] || 0) >= wird.count);
      if (allDone) {
        completedCategoriesRef.current.add(tab.key);
      }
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

  // --- Modal helpers ---
  const modalTab = selectedThikr ? tabs.find(t => t.key === selectedThikr.category) : null;
  const modalIndex = modalTab?.data.findIndex((w: any) => w.id === selectedThikr?.id) ?? 0;
  const modalTotal = modalTab?.data.length ?? 0;

  const navigateModal = useCallback((dir: number) => {
    if (!selectedThikr || !modalTab) return;
    const newIdx = modalIndex + dir;
    if (newIdx >= 0 && newIdx < modalTotal) {
      setSelectedThikr({ ...modalTab.data[newIdx], category: selectedThikr.category });
    }
  }, [selectedThikr, modalTab, modalIndex, modalTotal]);

  // Once a thikr is finished, tapping the body again jumps to the next one.
  // The timestamp guards against the stray tap that follows the completing tap.
  const completedAtRef = useRef(0);

  const goToNextThikr = useCallback(() => {
    if (!selectedThikr) return;
    const next = getNextThikr(selectedThikr.category, selectedThikr.id);
    if (!next) return;
    vibrate(10);
    setSelectedThikr({ ...next, category: selectedThikr.category });
  }, [selectedThikr, getNextThikr]);

  const handleModalTap = useCallback(() => {
    if (!selectedThikr) return;
    if (isCompleted(selectedThikr.category, selectedThikr.id, selectedThikr.count)) {
      if (Date.now() - completedAtRef.current < 700) return;
      goToNextThikr();
      return;
    }
    const newCount = getCount(selectedThikr.category, selectedThikr.id) + 1;
    if (newCount >= selectedThikr.count) {
      completedAtRef.current = Date.now();
    }
    handleCountChange(selectedThikr.category, selectedThikr.id, newCount, selectedThikr.count);
  }, [selectedThikr, counts, handleCountChange, goToNextThikr]);

  const countOnCard = (category: string, wird: { id: number; count: number }) => {
    const current = getCount(category, wird.id);
    if (current >= wird.count) return;
    handleCountChange(category, wird.id, current + 1, wird.count);
  };

  // Close the sheet with Escape
  useEffect(() => {
    if (!selectedThikr) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedThikr(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedThikr]);

  const sheetEase = [0.25, 1, 0.5, 1] as const;
  const chevron = "rtl:-scale-x-100";

  return (
    <PageShell size="wide">
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title={t("title")}
          action={<StreakBanner streakData={streakData} categories={categoryKeys} />}
          className="mb-6 md:mb-8"
        />

        <Tabs value={view} onValueChange={(v) => setView(v as "today" | "progress")}>
          {/* Today / Progress — quieter than the category pills below */}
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
                onOpenCategory={(category) => {
                  setSelectedIndex(Math.max(0, tabs.findIndex((tab) => tab.key === category)));
                  setView("today");
                }}
              />
            )}
          </TabsContent>

          <TabsContent value="today">
            <Tabs
              value={String(selectedIndex)}
              onValueChange={(val) => setSelectedIndex(Number(val))}
              className="flex flex-col gap-6"
            >
              {/* Four equal columns on mobile (label over count), a row from sm up */}
              <TabsList className="grid w-full grid-cols-4 bg-surface border-line backdrop-blur-none sm:inline-flex sm:w-auto sm:self-start">
                {tabs.map((tab, index) => {
                  const completedCount = getCompletedCount(tab);
                  const allDone = completedCount === tab.data.length;
                  return (
                    <TabsTrigger
                      key={tab.key}
                      value={String(index)}
                      className="min-w-0 flex-col gap-0.5 px-1 py-1.5 whitespace-normal text-center leading-tight sm:whitespace-nowrap text-ink-3 hover:text-ink hover:bg-ink/5 data-[state=active]:bg-surface-2 data-[state=active]:text-ink focus-visible:ring-0 sm:flex-row sm:gap-2 sm:px-3 sm:py-2"
                    >
                      <span className="hidden sm:inline-flex">{tab.icon}</span>
                      <span>{tab.title}</span>
                      <span
                        dir="ltr"
                        className={`text-[11px] font-normal tabular-nums ${allDone ? "text-accent" : "text-ink-3"}`}
                      >
                        {completedCount}/{tab.data.length}
                      </span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              {tabs.map((tab, index) => (
                <TabsContent key={tab.key} value={String(index)}>
                  <AnimatePresence mode="wait">
                    {selectedIndex === index && (
                      <motion.div
                        key={tab.title}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                      >
                        {/* Category heading — same family as the page title */}
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-4">
                          <h2 className="text-lg font-english font-medium text-ink text-balance">
                            {t(`${tab.key}Title`)}
                          </h2>
                          <p className="text-[13px] text-ink-3 font-english tabular-nums">
                            {t("completedOf", { completed: getCompletedCount(tab), total: tab.data.length })}
                          </p>
                          {getCompletedCount(tab) > 0 && (
                            <button
                              onClick={() => {
                                if (rollOver()) {
                                  setCounts({});
                                  return;
                                }
                                const keys = tab.data.map(w => progressKey(tab.key, w.id));
                                setCounts(prev => {
                                  const next = { ...prev };
                                  keys.forEach(k => delete next[k]);
                                  return next;
                                });
                              }}
                              className="ms-auto text-xs text-ink-3 hover:text-red-400 font-english
                                px-2 py-1 rounded-lg hover:bg-red-500/10 transition-colors"
                            >
                              {t("resetAll")}
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                          {tab.data.map((wird: any) => {
                            const currentCount = getCount(tab.key, wird.id);
                            const completed = isCompleted(tab.key, wird.id, wird.count);

                            return (
                              <div
                                key={`${index}-${wird.id}`}
                                className="group relative flex flex-col gap-2 p-4 sm:p-5 rounded-xl border border-line
                                  bg-surface hover:border-line-strong transition-colors"
                              >
                                {/* Whole card opens the thikr; the counter below sits above it */}
                                <button
                                  onClick={() => setSelectedThikr({ ...wird, category: tab.key })}
                                  className="text-start after:absolute after:inset-0 after:rounded-xl after:content-['']"
                                >
                                  <h3 className="font-english font-medium text-sm text-ink">
                                    {t(`${tab.key}_${wird.id}_title`)}
                                  </h3>
                                </button>

                                <p
                                  lang="ar"
                                  dir="rtl"
                                  className={`font-Scheherazade_New text-arabic-base leading-[2] line-clamp-2 text-start transition-colors
                                    ${completed ? "text-ink-3" : "text-ink-2"}`}
                                >
                                  {wird.text}
                                </p>

                                <div className="mt-auto flex items-center justify-end pt-1">
                                  <button
                                    onClick={() => countOnCard(tab.key, wird)}
                                    disabled={completed}
                                    aria-label={t("countLabel", { current: currentCount, total: wird.count })}
                                    className={`relative z-10 inline-flex items-center gap-1.5 h-8 min-w-14 px-3 rounded-lg
                                      text-xs font-english font-medium tabular-nums transition-colors
                                      ${completed
                                        ? "bg-accent-soft text-accent cursor-default"
                                        : currentCount > 0
                                          ? "border border-accent-line text-ink hover:bg-accent-soft"
                                          : "border border-line text-ink-2 hover:bg-surface-2 hover:text-ink"
                                      }`}
                                  >
                                    {completed && (
                                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                      </svg>
                                    )}
                                    <span dir="ltr">{currentCount} / {wird.count}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </TabsContent>
              ))}
            </Tabs>
          </TabsContent>
        </Tabs>
      </div>

      {/* Bottom sheet */}
      <AnimatePresence>
        {selectedThikr && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={() => setSelectedThikr(null)}
              className="fixed inset-0 z-50 bg-black/50"
            />

            <motion.div
              key="sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="thikr-sheet-title"
              initial={reduceMotion ? { opacity: 0 } : { y: "100%" }}
              animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { y: "100%" }}
              transition={{ duration: 0.3, ease: sheetEase }}
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-2xl
                bg-bg rounded-t-2xl border-t border-x border-line shadow-pop
                flex flex-col overflow-hidden
                h-[90vh] sm:h-[85vh] sm:max-h-[760px]"
            >
              {/* Position in the category */}
              <div className="h-0.5 bg-line flex-shrink-0">
                <motion.div
                  className="h-full bg-accent"
                  animate={{ width: `${((modalIndex + 1) / Math.max(modalTotal, 1)) * 100}%` }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                />
              </div>

              {/* Handle + header */}
              <div className="pt-2.5 pb-2 px-4 flex-shrink-0">
                <div className="w-9 h-1 rounded-full bg-line-strong mx-auto mb-3" />
                <div className="flex items-center justify-between gap-3">
                  <span dir="ltr" className="text-xs text-ink-3 font-english tabular-nums flex-shrink-0 w-12 text-start">
                    {modalIndex + 1} / {modalTotal}
                  </span>
                  <h3 id="thikr-sheet-title" className="text-sm text-ink font-english font-medium truncate text-center flex-1">
                    {t(`${selectedThikr.category}_${selectedThikr.id}_title`)}
                  </h3>
                  <div className="w-12 flex justify-end flex-shrink-0">
                    <button
                      onClick={() => setSelectedThikr(null)}
                      aria-label={t("close")}
                      className="w-9 h-9 rounded-lg hover:bg-surface-2
                        flex items-center justify-center text-ink-3 hover:text-ink transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              {/* Full-body tap zone */}
              <div
                className="flex-1 overflow-y-auto overscroll-contain cursor-pointer select-none"
                onClick={handleModalTap}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedThikr.id}
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    className="flex flex-col items-center px-6 sm:px-10 py-6 min-h-full"
                  >
                    {/* Counter — the primary control */}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleModalTap(); }}
                      aria-label={t("countLabel", { current: getCount(selectedThikr.category, selectedThikr.id), total: selectedThikr.count })}
                      className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center mb-2 flex-shrink-0 rounded-full"
                    >
                      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                        <circle
                          cx="60" cy="60" r={RING_RADIUS} fill="none"
                          stroke="currentColor" className="text-line-strong" strokeWidth="2.5"
                        />
                        <motion.circle
                          cx="60" cy="60" r={RING_RADIUS} fill="none"
                          stroke="currentColor"
                          className="text-accent"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeDasharray={RING_CIRCUMFERENCE}
                          initial={false}
                          animate={{
                            strokeDashoffset: RING_CIRCUMFERENCE * (1 - Math.min(getCount(selectedThikr.category, selectedThikr.id) / selectedThikr.count, 1))
                          }}
                          transition={{ duration: 0.3, ease: "easeOut" }}
                        />
                      </svg>
                      <AnimatePresence mode="wait" initial={false}>
                        {isCompleted(selectedThikr.category, selectedThikr.id, selectedThikr.count) ? (
                          <motion.span
                            key="check"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.2, ease: "easeOut" }}
                            className="text-accent"
                          >
                            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </motion.span>
                        ) : (
                          <motion.span
                            key="count"
                            dir="ltr"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.15 }}
                            className="flex items-baseline gap-1 font-english tabular-nums"
                          >
                            <span className="text-3xl sm:text-4xl font-medium text-ink">{getCount(selectedThikr.category, selectedThikr.id)}</span>
                            <span className="text-sm text-ink-3">/ {selectedThikr.count}</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>

                    <p className="text-xs text-ink-3 font-english mb-6 sm:mb-8">
                      {isCompleted(selectedThikr.category, selectedThikr.id, selectedThikr.count)
                        ? getNextThikr(selectedThikr.category, selectedThikr.id) ? t("tapToContinue") : t("completed")
                        : t("tapToCount")}
                    </p>

                    {/* Arabic text — the hero */}
                    <p
                      lang="ar"
                      dir="rtl"
                      className={`font-Scheherazade_New text-arabic-lg sm:text-arabic-xl text-center text-balance w-full transition-colors duration-300
                        ${isCompleted(selectedThikr.category, selectedThikr.id, selectedThikr.count) ? "text-ink-2" : "text-ink"}`}
                    >
                      {selectedThikr.text}
                    </p>

                    {/* Source & benefit — in the interface language */}
                    {(() => {
                      const source = t(`${selectedThikr.category}_${selectedThikr.id}_source`);
                      const benefit = t(`${selectedThikr.category}_${selectedThikr.id}_benefit`);
                      if (!source && !benefit) return null;
                      return (
                        <div
                          className={`mt-8 pt-5 border-t border-line w-full max-w-prose space-y-2 text-start
                            ${isArabicUI ? "font-Scheherazade_New" : "font-english"}`}
                        >
                          {benefit && (
                            <p className={`text-ink-2 text-pretty ${isArabicUI ? "text-base leading-loose" : "text-sm leading-relaxed"}`}>
                              {benefit}
                            </p>
                          )}
                          {source && (
                            <p className={`text-ink-3 ${isArabicUI ? "text-sm" : "text-xs"}`}>{source}</p>
                          )}
                        </div>
                      );
                    })()}

                    {/* Next — appears once this thikr is complete */}
                    <div className="mt-8 h-11 flex justify-center">
                      <AnimatePresence mode="wait">
                        {isCompleted(selectedThikr.category, selectedThikr.id, selectedThikr.count) && (
                          getNextThikr(selectedThikr.category, selectedThikr.id) ? (
                            <motion.button
                              key="next-btn"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.2, ease: "easeOut" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                goToNextThikr();
                              }}
                              className="flex items-center gap-2 h-11 px-5 rounded-lg
                                bg-accent-soft border border-accent-line text-ink hover:bg-accent/20
                                text-sm font-english transition-colors"
                            >
                              {t("next")}
                              <svg className={`w-4 h-4 ${chevron}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                              </svg>
                            </motion.button>
                          ) : (
                            <motion.p
                              key="all-done"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="self-center text-sm text-accent font-english"
                            >
                              {t("allDone")}
                            </motion.p>
                          )
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Bottom navigation */}
              <div className="flex items-center justify-between px-4 py-3 border-t border-line flex-shrink-0 safe-area-bottom">
                <button
                  onClick={(e) => { e.stopPropagation(); navigateModal(-1); }}
                  disabled={modalIndex <= 0}
                  aria-label={t("previous")}
                  className="w-10 h-10 rounded-lg flex items-center justify-center
                    text-ink-3 hover:text-ink hover:bg-surface-2 transition-colors
                    disabled:opacity-30 disabled:pointer-events-none"
                >
                  <svg className={`w-5 h-5 ${chevron}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                {getCount(selectedThikr.category, selectedThikr.id) > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCountChange(selectedThikr.category, selectedThikr.id, 0);
                    }}
                    className="text-xs text-ink-3 hover:text-red-400 transition-colors
                      px-3 py-1.5 rounded-lg hover:bg-red-500/10 font-english"
                  >
                    {t("reset")}
                  </button>
                )}

                <button
                  onClick={(e) => { e.stopPropagation(); navigateModal(1); }}
                  disabled={modalIndex >= modalTotal - 1}
                  aria-label={t("next")}
                  className="w-10 h-10 rounded-lg flex items-center justify-center
                    text-ink-3 hover:text-ink hover:bg-surface-2 transition-colors
                    disabled:opacity-30 disabled:pointer-events-none"
                >
                  <svg className={`w-5 h-5 ${chevron}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </PageShell>
  );
}
