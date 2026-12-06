"use client";
import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";

interface ThikrProps {
  Count: number;
  thikr: string;
  source?: string;
  benefit?: string;
  // Optional external state management
  externalCount?: number;
  onCountChange?: (count: number, completed: boolean) => void;
  // When true, renders without its own card wrapper (for use inside modals)
  inline?: boolean;
}

/**
 * A single thikr: full Arabic text in the Quran font, the counter as the
 * primary control, then benefit and source in the interface language.
 * (The athkar page renders its own sheet; this stays as a standalone view.)
 */
export default function Thikr({ Count, thikr, source, benefit, externalCount, onCountChange, inline = false }: ThikrProps) {
  const t = useTranslations("athkar");
  const reduceMotion = useReducedMotion();
  const [internalCount, setInternalCount] = useState(externalCount ?? 0);

  // Sync with external count if provided
  useEffect(() => {
    if (externalCount !== undefined) {
      setInternalCount(externalCount);
    }
  }, [externalCount]);

  const count = externalCount ?? internalCount;
  const completed = count >= Count;
  const progress = Math.min(count / Count, 1) * 100;

  const handleCount = useCallback(() => {
    if (completed) return;
    const newCount = count + 1;
    if (onCountChange) {
      onCountChange(newCount, newCount >= Count);
    } else {
      setInternalCount(newCount);
    }
  }, [count, Count, completed, onCountChange]);

  const handleReset = () => {
    if (onCountChange) {
      onCountChange(0, false);
    } else {
      setInternalCount(0);
    }
  };

  return (
    <motion.div
      className={`w-full flex flex-col gap-6
        ${inline ? "p-2" : "p-5 sm:p-6 rounded-xl border border-line bg-surface"}`}
      initial={inline || reduceMotion ? undefined : { opacity: 0, y: 8 }}
      animate={inline || reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      {/* Arabic text — the hero */}
      <p
        lang="ar"
        dir="rtl"
        className={`font-Scheherazade_New text-arabic-lg sm:text-arabic-xl text-start transition-colors duration-300
          ${completed ? "text-ink-2" : "text-ink"}`}
      >
        {thikr}
      </p>

      {(benefit || source) && (
        <div className="space-y-1.5 font-english">
          {benefit && <p className="text-sm text-ink-2 leading-relaxed text-pretty">{benefit}</p>}
          {source && <p className="text-xs text-ink-3">{source}</p>}
        </div>
      )}

      {/* Counter — primary control */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleCount}
          disabled={completed}
          aria-label={t("countLabel", { current: count, total: Count })}
          className={`relative flex-1 h-12 rounded-lg overflow-hidden border font-english text-sm font-medium tabular-nums
            transition-colors
            ${completed
              ? "bg-accent-soft border-accent-line text-accent cursor-default"
              : "bg-bg border-line text-ink hover:border-line-strong"
            }`}
        >
          {/* Fill shows progress toward the count */}
          <span
            aria-hidden="true"
            className="absolute inset-y-0 start-0 bg-accent-soft transition-[width] duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
          <span className="relative inline-flex items-center gap-2">
            <AnimatePresence initial={false}>
              {completed && (
                <motion.svg
                  key="check"
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </motion.svg>
              )}
            </AnimatePresence>
            <span dir="ltr">{count} / {Count}</span>
          </span>
        </button>

        {count > 0 && (
          <button
            type="button"
            onClick={handleReset}
            className="h-12 px-3 rounded-lg text-xs text-ink-3 hover:text-red-400 hover:bg-red-500/10 font-english transition-colors"
          >
            {t("reset")}
          </button>
        )}
      </div>
    </motion.div>
  );
}
