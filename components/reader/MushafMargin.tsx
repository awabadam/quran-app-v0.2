"use client";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** A note in the mushaf margin, on the printed line where it occurs. */
export interface PageMark {
  line: number;
  kind: "juz" | "hizb" | "rub" | "sajdah";
  juz: number;
  hizb: number;
  /** 0 = hizb start, 1 = ¼, 2 = ½, 3 = ¾ */
  quarter: number;
  verseKey: string;
}

const RUB_GLYPH = "۞";
const SAJDAH_GLYPH = "۩";
const QUARTER_KEYS = ["hizb", "quarter", "half", "threeQuarters"] as const;

export function useMarkLabel() {
  const t = useTranslations("mushaf");
  return (m: PageMark) =>
    m.kind === "sajdah"
      ? t("sajdah")
      : m.kind === "juz"
        ? t("juz", { n: m.juz })
        : t(QUARTER_KEYS[m.quarter], { n: m.hizb });
}

/**
 * Margin note beside one printed line: a juz, hizb or quarter start (۞) or a sajdah (۩).
 * Quiet ink, no hit target; `compact` keeps only the ornament where the margin is narrow
 * (its name stays available to assistive tech and as a tooltip).
 */
export function MarginMark({
  marks,
  side,
  compact,
}: {
  marks: PageMark[];
  side: "left" | "right";
  compact?: boolean;
}) {
  const locale = useLocale();
  const label = useMarkLabel();
  return (
    <span
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={cn(
        "absolute top-1/2 -translate-y-1/2 flex flex-col gap-1 pointer-events-none select-none",
        side === "right"
          ? cn("items-start", compact ? "left-[calc(100%+0.4rem)]" : "left-[calc(100%+1.25rem)]")
          : cn("items-end", compact ? "right-[calc(100%+0.4rem)]" : "right-[calc(100%+1.25rem)]")
      )}
    >
      {marks.map((m) => {
        const text = label(m);
        const glyph = m.kind === "sajdah" ? SAJDAH_GLYPH : RUB_GLYPH;
        return (
          <span
            key={`${m.kind}-${m.verseKey}`}
            title={compact ? text : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap font-english text-[11px] leading-none",
              m.kind === "juz" || m.kind === "sajdah" ? "text-ink-2" : "text-ink-3",
              // The ornament sits on the side nearest the text.
              (side === "left") !== (locale === "ar") && "flex-row-reverse"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "font-Scheherazade_New leading-none text-accent",
                m.kind === "sajdah" ? "text-[22px]" : "text-[15px]"
              )}
            >
              {glyph}
            </span>
            {compact ? <span className="sr-only">{text}</span> : text}
          </span>
        );
      })}
    </span>
  );
}

/** One-line summary of a page's notes, for the page footer where there is no margin. */
export function PageMarksInline({ marks, className }: { marks: PageMark[]; className?: string }) {
  const label = useMarkLabel();
  if (!marks.length) return null;
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink-3", className)}>
      {marks.map((m) => (
        <span key={`${m.kind}-${m.verseKey}`} className="inline-flex items-center gap-1 whitespace-nowrap">
          <span
            aria-hidden="true"
            className={cn("font-Scheherazade_New leading-none text-accent", m.kind === "sajdah" ? "text-[19px]" : "text-[13px]")}
          >
            {m.kind === "sajdah" ? SAJDAH_GLYPH : RUB_GLYPH}
          </span>
          {label(m)}
        </span>
      ))}
    </span>
  );
}
