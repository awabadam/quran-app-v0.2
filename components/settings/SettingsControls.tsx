"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, Upload, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  useSettings,
  DEFAULT_ACCENT,
  MAX_ACCENT_CHROMA,
  type ReadingTheme,
  type ReadingMode,
} from "@/context/SettingsContext";
import { useAudio } from "@/context/AudioContext";
import { RECITERS } from "@/lib/reciters";
import { cn } from "@/lib/utils";
import ColorWheel from "@/components/ColorWheel";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/*
 * Settings controls. They all live in one place: the settings popover / sheet
 * opened from the audio player (and the header / tab bar), see SettingsButton.
 */

const THEME_SWATCHES: { id: ReadingTheme; bg: string; ink: string; key: string }[] = [
  { id: "dark", bg: "#131316", ink: "#ececee", key: "themeDark" },
  { id: "sepia", bg: "#f5efe2", ink: "#3b2f22", key: "themeSepia" },
  { id: "light", bg: "#fbfbfc", ink: "#1c1c20", key: "themeLight" },
];

const FONT_PRESETS = [
  { label: "S", value: 22 },
  { label: "M", value: 28 },
  { label: "L", value: 36 },
  { label: "XL", value: 44 },
];

const optionBase = "rounded-xl border transition-[background-color,border-color,color] duration-150";
const optionIdle = "bg-surface border-line hover:border-line-strong";
const optionActive = "bg-accent-soft border-accent-line";

export function Field({
  label,
  aside,
  children,
  className,
}: {
  label: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-ink-3 font-english">{label}</span>
        {aside}
      </div>
      {children}
    </div>
  );
}

export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useSettings();
  const t = useTranslations("settings");
  return (
    <div className={cn("grid grid-cols-3 gap-2", !compact && "max-w-md")} role="radiogroup" aria-label={t("theme")}>
      {THEME_SWATCHES.map((sw) => {
        const active = theme === sw.id;
        return (
          <button
            key={sw.id}
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(sw.id)}
            className={cn(optionBase, compact ? "p-1.5" : "p-2", "text-center", active ? optionActive : optionIdle)}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-lg border border-black/10 font-Scheherazade_New",
                compact ? "h-8 text-base" : "h-12 text-xl"
              )}
              style={{ backgroundColor: sw.bg, color: sw.ink }}
              aria-hidden="true"
            >
              بِسْمِ
            </span>
            <span className={cn("mt-1 block text-xs font-english", active ? "text-ink font-medium" : "text-ink-3")}>
              {t(sw.key)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function AccentPicker({ compact = false }: { compact?: boolean }) {
  const { accent, setAccent } = useSettings();
  const t = useTranslations("settings");
  const custom = accent === "default" ? DEFAULT_ACCENT : accent;

  const chips = (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("accent")}>
      <button
        role="radio"
        aria-checked={accent === "default"}
        onClick={() => setAccent("default")}
        className={cn(
          optionBase,
          "h-8 px-2.5 inline-flex items-center gap-2 text-[13px] font-english",
          accent === "default" ? cn(optionActive, "text-ink") : cn(optionIdle, "text-ink-2")
        )}
      >
        <span
          aria-hidden="true"
          className="size-3 rounded-full"
          style={{ backgroundColor: `oklch(var(--accent-l) ${DEFAULT_ACCENT.c} ${DEFAULT_ACCENT.h})` }}
        />
        {t("accentDefault")}
      </button>
      <span
        className={cn(
          "h-8 px-2.5 inline-flex items-center gap-2 rounded-xl border text-[13px] font-english",
          accent !== "default" ? "border-accent-line bg-accent-soft text-ink" : "border-transparent text-ink-4"
        )}
      >
        <span aria-hidden="true" className="size-3 rounded-full bg-accent" />
        {t("accentCustom")}
      </span>
    </div>
  );

  if (compact) {
    return (
      <div className="flex items-center gap-4">
        <ColorWheel
          hue={custom.h}
          chroma={custom.c}
          maxChroma={MAX_ACCENT_CHROMA}
          onChange={(h, c) => setAccent({ h, c })}
          label={t("accentCustom")}
          size={96}
        />
        <div className="min-w-0 space-y-2">
          {chips}
          <p className="text-[12px] text-ink-3 font-english text-pretty">{t("accentHintShort")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <ColorWheel
        hue={custom.h}
        chroma={custom.c}
        maxChroma={MAX_ACCENT_CHROMA}
        onChange={(h, c) => setAccent({ h, c })}
        label={t("accentCustom")}
      />
      <div className="space-y-3">
        {chips}
        <p className="max-w-xs text-[13px] text-ink-3 font-english text-pretty">{t("accentHint")}</p>
        <div className="flex items-center gap-3 pt-1" aria-hidden="true">
          <span className="h-8 px-3 inline-flex items-center rounded-lg bg-accent text-on-accent text-sm font-medium font-english">
            {t("preview")}
          </span>
          <span className="ayah-marker text-2xl">{"۝٧"}</span>
          <bdi className="text-sm text-accent font-english underline underline-offset-4">Al-Fatihah</bdi>
        </div>
      </div>
    </div>
  );
}

export function FontSizeControl({ showPreview = true }: { showPreview?: boolean }) {
  const { fontSize, setFontSize, showTranslation } = useSettings();
  const t = useTranslations("settings");
  return (
    <Field label={t("fontSize")} aside={<span className="text-[13px] text-ink-3 font-english tabular-nums">{fontSize}px</span>}>
      <div className="grid grid-cols-4 gap-1.5 max-w-md">
        {FONT_PRESETS.map((preset) => {
          const active = fontSize === preset.value;
          return (
            <button
              key={preset.value}
              onClick={() => setFontSize(preset.value)}
              aria-pressed={active}
              className={cn(
                "py-1.5 rounded-lg border text-xs font-english transition-[background-color,border-color,color] duration-150",
                active
                  ? "bg-accent-soft border-accent-line text-ink font-medium"
                  : "bg-surface border-line text-ink-3 hover:text-ink hover:border-line-strong"
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <Slider
        min={18}
        max={60}
        step={1}
        value={[fontSize]}
        onValueChange={([val]) => setFontSize(val)}
        aria-label={t("fontSize")}
        className="py-1.5 max-w-md"
      />
      {showPreview && (
        <div className="py-4 border-y border-line">
          <p
            dir="rtl"
            lang="ar"
            className="font-Scheherazade_New text-ink text-center"
            style={{ fontSize: `${fontSize}px`, lineHeight: 2 }}
          >
            بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ <span className="ayah-marker">{"۝١"}</span>
          </p>
          {showTranslation && (
            <p dir="ltr" lang="en" className="mt-1 text-[13px] text-ink-3 font-english text-center">
              In the name of Allah, the Entirely Merciful, the Especially Merciful.
            </p>
          )}
        </div>
      )}
    </Field>
  );
}

function LayoutGlyph({ mode, active }: { mode: ReadingMode; active: boolean }) {
  const rule = active ? "bg-ink/70" : "bg-ink/20";
  const frame = active ? "border-ink/40" : "border-ink/15";
  if (mode === "spread") {
    return (
      <div className="flex justify-center gap-0.5" aria-hidden="true">
        {[0, 1].map((side) => (
          <div
            key={side}
            className={cn(
              "w-4 h-10 border p-0.5 flex flex-col gap-0.5",
              side === 0 ? "rounded-s border-e-0" : "rounded-e border-s-0",
              frame
            )}
          >
            <div className={cn("h-px w-full rounded", rule)} />
            <div className={cn("h-px w-2/3 rounded", rule)} />
          </div>
        ))}
      </div>
    );
  }
  const widths = mode === "flow" ? ["w-full", "w-3/4", "w-full", "w-1/2"] : ["w-full", "w-full", "w-full"];
  return (
    <div className="flex justify-center" aria-hidden="true">
      <div
        className={cn(
          "w-8 h-10 rounded border flex flex-col justify-center px-1",
          mode === "flow" ? "items-center gap-0.5" : "gap-1",
          frame
        )}
      >
        {widths.map((w, i) => (
          <div key={i} className={cn("h-px rounded", w, rule)} />
        ))}
      </div>
    </div>
  );
}

export function LayoutPicker() {
  const { readingMode, setReadingMode } = useSettings();
  const t = useTranslations("settings");
  return (
    <Field label={t("layout")}>
      <div className="grid grid-cols-3 gap-2 max-w-md">
        {(["flow", "line", "spread"] as ReadingMode[]).map((mode) => {
          const active = readingMode === mode;
          return (
            <button
              key={mode}
              onClick={() => setReadingMode(mode)}
              aria-pressed={active}
              className={cn(optionBase, "p-3 text-center", active ? optionActive : optionIdle)}
            >
              <LayoutGlyph mode={mode} active={active} />
              <p className={cn("mt-2 text-xs font-english", active ? "text-ink font-medium" : "text-ink-3")}>
                {t(mode)}
              </p>
            </button>
          );
        })}
      </div>
    </Field>
  );
}

export function ToggleRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm text-ink font-english">{title}</span>
        {hint && <span className="block text-[12px] text-ink-3 font-english text-pretty">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </label>
  );
}

export function ReadingToggles() {
  const { showTranslation, setShowTranslation, autoScroll, setAutoScroll } = useSettings();
  const t = useTranslations("settings");
  return (
    <div className="space-y-2 max-w-md">
      <ToggleRow
        title={t("englishTranslation")}
        hint={t("saheehInternational")}
        checked={showTranslation}
        onChange={setShowTranslation}
      />
      <ToggleRow title={t("autoScroll")} hint={t("autoScrollHint")} checked={autoScroll} onChange={setAutoScroll} />
    </div>
  );
}

export function ReciterSelect() {
  const { reciterId, setReciterId } = useAudio();
  const tAudio = useTranslations("audio");
  const locale = useLocale();
  const isArabicLocale = locale === "ar";
  return (
    <Field label={tAudio("reciter")}>
      <Select value={String(reciterId)} onValueChange={(v) => setReciterId(Number(v))}>
        <SelectTrigger className="w-full max-w-md p-2.5 h-auto bg-surface border-line">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RECITERS.map((reciter) => (
            <SelectItem key={reciter.id} value={String(reciter.id)}>
              {isArabicLocale ? reciter.arabicName : reciter.name}
              {reciter.style ? ` (${reciter.style})` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

const BACKUP_KEYS = [
  "quran-bookmarks",
  "readingProgress",
  "athkar-streaks",
  "athkar-progress",
  "athkar-history",
  "quran-font-size",
  "quran-reading-mode",
  "quran-show-translation",
  "quran-auto-scroll",
  "quran-reciter-id",
  "quran-playback-rate",
  "quran-theme",
  "quran-accent",
  "quran-tajweed",
  "quran-focus",
] as const;

const smallButton =
  "h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-english transition-colors duration-150";

/** Export / import a JSON backup of bookmarks, progress and preferences; reset preferences. */
export function DataControls() {
  const { resetSettings } = useSettings();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = useTranslations("settings");

  const handleExport = () => {
    try {
      const payload: Record<string, string> = {};
      for (const key of BACKUP_KEYS) {
        const val = localStorage.getItem(key);
        if (val !== null) payload[key] = val;
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `quran-app-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(t("backupDone"));
    } catch {
      toast.error(t("backupFailed"));
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (typeof parsed !== "object" || parsed === null) throw new Error("Invalid backup format");
      for (const key of BACKUP_KEYS) {
        if (typeof parsed[key] === "string") localStorage.setItem(key, parsed[key]);
      }
      toast.success(t("backupRestored"));
      setTimeout(() => window.location.reload(), 600);
    } catch {
      toast.error(t("backupInvalid"));
    } finally {
      e.target.value = "";
    }
  };

  return (
    <Field label={t("data")}>
      <p className="text-[12px] text-ink-3 font-english text-pretty">{t("backupHint")}</p>
      <div className="flex flex-wrap gap-1.5">
        <button onClick={handleExport} className={cn(smallButton, "bg-surface-2 border border-line text-ink-2 hover:text-ink")}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          {t("export")}
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className={cn(smallButton, "bg-surface-2 border border-line text-ink-2 hover:text-ink")}
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          {t("import")}
        </button>
        <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
        <button
          onClick={() => {
            resetSettings();
            toast(t("resetDone"));
          }}
          className={cn(smallButton, "text-ink-3 hover:text-ink hover:bg-ink/5")}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          {t("reset")}
        </button>
      </div>
    </Field>
  );
}

/** Every setting, stacked for a popover or bottom sheet. */
export function SettingsContent() {
  const t = useTranslations("settings");
  return (
    <div className="space-y-6">
      <Field label={t("theme")}>
        <ThemePicker compact />
      </Field>
      <Field label={t("accent")}>
        <AccentPicker compact />
      </Field>
      <FontSizeControl showPreview={false} />
      <LayoutPicker />
      <ReadingToggles />
      <ReciterSelect />
      <div className="pt-5 border-t border-line">
        <DataControls />
      </div>
    </div>
  );
}
