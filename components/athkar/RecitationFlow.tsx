"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { progressKey, type AthkarCategory, type Counts, type Thikr } from "@/lib/athkarProgress";
import ProgressRing from "./ProgressRing";

interface RecitationFlowProps {
  category: AthkarCategory;
  items: Thikr[];
  counts: Counts;
  initialIndex: number;
  isArabicUI: boolean;
  /** Line under the completion message, e.g. the streak */
  streakLine?: string;
  onCount: (id: number, next: number, max: number) => void;
  onClose: () => void;
}

/** Pause on a finished thikr before moving on, so the check registers. */
const ADVANCE_MS = 650;
/** Taps that land this soon after the advance still belong to the last thikr. */
const SPILL_MS = 300;

/**
 * Recite one thikr at a time. The whole screen counts a tap; the ring at the
 * bottom (in thumb reach) shows this thikr's count, the segments at the top
 * the category. A finished thikr moves on by itself to the next unfinished
 * one; the last shows a completion screen.
 *
 * Full screen over the app chrome, so the text gets every line it can.
 * Keyboard: Space/Enter count, arrows move (mirrored in RTL), Escape closes.
 * The browser back button closes it too.
 */
export default function RecitationFlow({
  category,
  items,
  counts,
  initialIndex,
  isArabicUI,
  streakLine,
  onCount,
  onClose,
}: RecitationFlowProps) {
  const t = useTranslations("athkar");
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(() => Math.min(Math.max(initialIndex, 0), items.length - 1));
  const [direction, setDirection] = useState(1);
  const [finished, setFinished] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const blockedUntilRef = useRef(0);

  const item = items[index];
  const countOf = useCallback((w: Thikr) => counts[progressKey(category, w.id)] || 0, [counts, category]);
  const current = countOf(item);
  const done = current >= item.count;
  const isDone = items.map((w) => countOf(w) >= w.count);

  const title = t(`${category}_${item.id}_title`);
  const rawSource = t.has(`${category}_${item.id}_source`) ? t(`${category}_${item.id}_source`) : "";
  // Many sources just repeat the title (a surah's name); say it once.
  const source = rawSource.trim() === title.trim() ? "" : rawSource;
  const benefit = t.has(`${category}_${item.id}_benefit`) ? t(`${category}_${item.id}_benefit`) : "";

  const clearTimer = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const goTo = useCallback((next: number, opts: { auto?: boolean } = {}) => {
    clearTimer();
    if (next < 0 || next >= items.length) return;
    if (!opts.auto) blockedUntilRef.current = 0;
    setDirection(next >= index ? 1 : -1);
    setFinished(false);
    setIndex(next);
  }, [index, items.length]);

  // Close through history when we pushed an entry, so Back and the button agree.
  const close = useCallback(() => {
    clearTimer();
    if (typeof window !== "undefined" && window.history.state?.athkarFlow) window.history.back();
    else onClose();
  }, [onClose]);

  const tap = useCallback(() => {
    if (finished || Date.now() < blockedUntilRef.current) return;
    if (done) {
      // Reviewing a finished thikr: a tap simply moves along.
      if (index < items.length - 1) goTo(index + 1);
      return;
    }
    const next = current + 1;
    onCount(item.id, next, item.count);
    if (next < item.count) return;

    // Finished: find the next unfinished thikr, forward first, then wrap.
    const order = [...items.keys()].slice(index + 1).concat([...items.keys()].slice(0, index));
    const target = order.find((i) => !isDone[i]);
    blockedUntilRef.current = Date.now() + ADVANCE_MS + SPILL_MS;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (target === undefined) {
        setFinished(true);
      } else {
        goTo(target, { auto: true });
      }
    }, ADVANCE_MS);
  }, [finished, done, index, items, current, item, isDone, onCount, goTo]);

  const resetCurrent = () => {
    clearTimer();
    blockedUntilRef.current = 0;
    onCount(item.id, 0, item.count);
  };

  // New thikr: start at its top.
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 });
  }, [index, finished]);

  useEffect(() => () => clearTimer(), []);

  // Focus inside on open, back to where it came from on close; lock page scroll.
  useEffect(() => {
    const returnTo = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prevOverflow;
      returnTo?.focus?.({ preventScroll: true });
    };
  }, []);

  // One history entry while open (guarded against the dev double-mount).
  useEffect(() => {
    if (!window.history.state?.athkarFlow) {
      window.history.pushState({ ...window.history.state, athkarFlow: true }, "");
    }
    const onPop = () => {
      if (!window.history.state?.athkarFlow) onClose();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [onClose]);

  // Keyboard, in one place. Buttons keep their native Space/Enter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      // Something else (a menu, the command palette) owns the keyboard.
      if (target && !dialogRef.current?.contains(target) && target !== document.body) return;

      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        if (target?.closest("button, a")) return;
        e.preventDefault();
        if (!e.repeat) tap();
        return;
      }
      const forward = isArabicUI ? "ArrowLeft" : "ArrowRight";
      const back = isArabicUI ? "ArrowRight" : "ArrowLeft";
      if (e.key === forward || e.key === back) {
        e.preventDefault();
        if (finished) {
          if (e.key === back) goTo(items.length - 1);
          return;
        }
        goTo(index + (e.key === forward ? 1 : -1));
        return;
      }
      if (e.key === "Tab") {
        // Keep focus inside the dialog.
        const nodes = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
        if (!nodes || nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tap, goTo, close, index, finished, items.length, isArabicUI]);

  // Taps anywhere on the reading surface count; real buttons handle themselves.
  const onSurfaceClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    tap();
  };

  // Buttons that shouldn't steal focus from the surface on pointer clicks
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  const slide = reduceMotion ? 0 : 20 * direction * (isArabicUI ? -1 : 1);
  const doneTotal = isDone.filter(Boolean).length;

  const chevron = "size-5 rtl:-scale-x-100";
  const iconButton =
    "grid size-11 place-items-center rounded-full text-ink-3 transition-colors hover:bg-ink/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-30";

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="recite-title"
      tabIndex={-1}
      initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
      transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
      className="fixed inset-0 z-50 flex h-dvh flex-col bg-bg outline-none"
    >
      {/* Top: leave, where you are, reset */}
      <header className="shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-2 md:px-4">
          <button type="button" onClick={close} onMouseDown={keepFocus} aria-label={t("backToList")} className={iconButton}>
            <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p id="recite-title" className="truncate text-sm font-english font-medium text-ink">
              {t(`${category}Title`)}
            </p>
            <p className="text-xs font-english tabular-nums text-ink-3">
              {finished
                ? t("completedOf", { completed: doneTotal, total: items.length })
                : t("positionOf", { current: index + 1, total: items.length })}
            </p>
          </div>
          <button
            type="button"
            onClick={resetCurrent}
            onMouseDown={keepFocus}
            aria-label={t("reset")}
            title={t("reset")}
            disabled={finished || current === 0}
            className={cn(iconButton, (finished || current === 0) && "invisible")}
          >
            <svg className="size-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" />
            </svg>
          </button>
        </div>

        {/* The category: one segment per thikr */}
        <div className="mx-auto flex max-w-3xl gap-[3px] px-4 md:px-6" aria-hidden="true">
          {items.map((w, i) => (
            <span
              key={w.id}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors duration-300",
                isDone[i] ? "bg-accent" : i === index && !finished ? "bg-ink-3" : "bg-ink/10"
              )}
            />
          ))}
        </div>
      </header>

      {/* The reading surface: tap anywhere to count */}
      <div
        ref={scrollerRef}
        onClick={onSurfaceClick}
        className="min-h-0 flex-1 cursor-pointer select-none overflow-y-auto overscroll-contain
          [mask-image:linear-gradient(to_bottom,transparent,black_1.5rem,black_calc(100%-2.5rem),transparent)]"
      >
        <AnimatePresence mode="wait" initial={false}>
          {finished ? (
            <motion.div
              key="finished"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-6 py-10 text-center"
            >
              <span className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent">
                <svg className="size-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <p className="mt-6 text-xl font-english text-ink text-balance" role="status">
                {t(`${category}Done`)}
              </p>
              {streakLine && <p className="mt-2 text-sm font-english text-ink-3">{streakLine}</p>}
            </motion.div>
          ) : (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, x: slide }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -slide }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-6 py-10 md:px-10"
            >
              <h2
                className={cn(
                  "mb-6 text-center text-ink-3",
                  isArabicUI ? "font-Scheherazade_New text-lg" : "font-english text-[13px] tracking-wide"
                )}
              >
                {title}
              </h2>
              <p
                lang="ar"
                dir="rtl"
                className={cn(
                  "text-center font-Scheherazade_New text-arabic-lg leading-[2.15] transition-colors duration-300 md:text-arabic-2xl md:leading-[2.1]",
                  done ? "text-ink-2" : "text-ink"
                )}
              >
                {item.text}
              </p>
              {(benefit || source) && (
                <div
                  className={cn(
                    "mx-auto mt-10 max-w-prose space-y-2 text-center",
                    isArabicUI ? "font-Scheherazade_New" : "font-english"
                  )}
                >
                  {benefit && (
                    <p className={cn("text-pretty text-ink-3", isArabicUI ? "text-base leading-loose" : "text-sm leading-relaxed")}>
                      {benefit}
                    </p>
                  )}
                  {source && <p className={cn("text-ink-4", isArabicUI ? "text-sm" : "text-xs")}>{source}</p>}
                </div>
              )}
            </motion.article>
          )}
        </AnimatePresence>
      </div>

      {/* Thumb zone: previous, the counter, next; once finished, the way out */}
      {finished ? (
        <div className="shrink-0 px-6 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-sm items-center gap-3">
            <button
              type="button"
              onClick={() => goTo(items.length - 1)}
              onMouseDown={keepFocus}
              aria-label={t("previous")}
              className={iconButton}
            >
              <svg className={chevron} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={close}
              className="h-12 flex-1 rounded-full bg-accent text-sm font-english font-medium text-on-accent transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] motion-reduce:active:scale-100"
            >
              {t("backToList")}
            </button>
            <span className="size-11 shrink-0" aria-hidden="true" />
          </div>
        </div>
      ) : (
        <div
          onClick={onSurfaceClick}
          className="shrink-0 cursor-pointer select-none px-6 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto flex max-w-sm items-center justify-between">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              onMouseDown={keepFocus}
              disabled={index === 0}
              aria-label={t("previous")}
              className={iconButton}
            >
              <svg className={chevron} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <button
              type="button"
              onClick={tap}
              aria-label={t("countLabel", { current, total: item.count })}
              className="relative grid size-24 place-items-center rounded-full bg-ink/[0.04] transition-transform duration-150
                active:scale-[0.96] motion-reduce:active:scale-100"
            >
              <ProgressRing value={current / item.count} stroke={3.5} className="absolute inset-0 size-24" />
              {done ? (
                <svg className="size-8 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <span dir="ltr" className="flex flex-col items-center font-english tabular-nums leading-none">
                  <span className="text-[1.75rem] font-medium text-ink">{current}</span>
                  <span className="mt-1 text-[11px] text-ink-3">/ {item.count}</span>
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => goTo(index + 1)}
              onMouseDown={keepFocus}
              disabled={index === items.length - 1}
              aria-label={t("next")}
              className={iconButton}
            >
              <svg className={chevron} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          <p className="mt-3 text-center text-xs font-english text-ink-4" aria-hidden="true">
            <span className="[@media(hover:hover)]:hidden">{t("tapAnywhere")}</span>
            <span className="hidden [@media(hover:hover)]:inline">{t("keysHint")}</span>
          </p>
        </div>
      )}

      {/* Count changes, spoken */}
      <p className="sr-only" aria-live="polite">
        {finished ? t(`${category}Done`) : done ? t("doneShort") : current > 0 ? `${current} / ${item.count}` : ""}
      </p>
    </motion.div>
  );
}
