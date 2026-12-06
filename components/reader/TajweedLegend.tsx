"use client";
import { useLocale, useTranslations } from "next-intl";
import { useSettings, type ReadingTheme } from "@/context/SettingsContext";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// Rule colours as drawn by the KFGQPC V4 font's palette for each theme (palette 0 light,
// 1 dark, 2 sepia), in the order and with the swatches quran.com's tajweed bar uses.
const RULES = ["edgham", "mad2", "mad246", "mad45", "mad6", "ekhfa", "qalqala", "tafkhim"] as const;
type Rule = (typeof RULES)[number];
const SWATCHES: Record<ReadingTheme, Record<Rule, string>> = {
  light: {
    edgham: "#a5a5a5",
    mad2: "#ce9e00",
    mad246: "#ff7b00",
    mad45: "#f40000",
    mad6: "#b50000",
    ekhfa: "#09b000",
    qalqala: "#2fadff",
    tafkhim: "#3f48e6",
  },
  dark: {
    edgham: "#999999",
    mad2: "#ffc1e0",
    mad246: "#ff8e3b",
    mad45: "#ff5e8e",
    mad6: "#e30000",
    ekhfa: "#26b55d",
    qalqala: "#00deff",
    tafkhim: "#3c84d5",
  },
  sepia: {
    edgham: "#ababab",
    mad2: "#c09725",
    mad246: "#e67b00",
    mad45: "#ff0000",
    mad6: "#b7001c",
    ekhfa: "#09b000",
    qalqala: "#00b4e0",
    tafkhim: "#134fe1",
  },
};

// Pause marks of the Madani mushaf, drawn on a tatweel so the small high signs stand alone.
const WAQF = [
  { key: "lazim", sign: "ـۘ" },
  { key: "la", sign: "ـۙ" },
  { key: "jaiz", sign: "ـۚ" },
  { key: "wasl", sign: "ـۖ" },
  { key: "waqf", sign: "ـۗ" },
  { key: "muanaqa", sign: "ـۛ" },
] as const;

function Heading({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] text-ink-3 font-english mb-2">{children}</p>;
}

export function TajweedRules({ className }: { className?: string }) {
  const { theme } = useSettings();
  const t = useTranslations("mushaf");
  return (
    <div className={className}>
      <Heading>{t("tajweedColors")}</Heading>
      <ul className="space-y-1.5">
        {RULES.map((rule) => (
          <li key={rule} className="flex items-center gap-2 text-[11px] leading-tight text-ink-3 font-english">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: SWATCHES[theme][rule] }}
            />
            {t(`rules.${rule}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WaqfSigns({ className }: { className?: string }) {
  const t = useTranslations("mushaf");
  return (
    <div className={className}>
      <Heading>{t("pauseSigns")}</Heading>
      <ul className="space-y-1">
        {WAQF.map(({ key, sign }) => (
          <li key={key} className="flex items-center gap-2 text-[11px] leading-tight text-ink-3 font-english">
            <span
              lang="ar"
              aria-hidden="true"
              className="w-6 shrink-0 text-center text-[24px] leading-[1.1] text-ink-2"
            >
              {sign}
            </span>
            {t(`waqf.${key}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The margin legend, while tajweed is on: the rule colours, then the pause signs. */
export function MushafLegend({ waqf = true }: { waqf?: boolean }) {
  const { showTajweed } = useSettings();
  const locale = useLocale();
  if (!showTajweed) return null;
  return (
    <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="flex flex-col gap-5 select-none">
      <TajweedRules />
      {waqf && <WaqfSigns />}
    </div>
  );
}

/** Small trigger for the legend where the margin has no room for it. */
export function LegendButton({ className }: { className?: string }) {
  const { showTajweed } = useSettings();
  const locale = useLocale();
  const t = useTranslations("mushaf");
  if (!showTajweed) return null;
  return (
    <Popover>
      <PopoverTrigger
        aria-label={t("legend")}
        className={cn(
          "inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-english text-ink-3",
          "hover:text-ink hover:bg-ink/5 transition-colors duration-150",
          className
        )}
      >
        <span aria-hidden="true" className="flex -space-x-0.5">
          {(["mad6", "ekhfa", "qalqala"] as const).map((r) => (
            <TajweedDot key={r} rule={r} />
          ))}
        </span>
        <span className="hidden sm:inline whitespace-nowrap">{t("legend")}</span>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-64 p-4">
        <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="grid gap-5">
          <TajweedRules />
          <WaqfSigns />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function TajweedDot({ rule }: { rule: Rule }) {
  const { theme } = useSettings();
  return (
    <span
      className="size-2 rounded-full ring-2 ring-bg"
      style={{ backgroundColor: SWATCHES[theme][rule] }}
    />
  );
}
