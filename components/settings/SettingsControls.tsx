"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, Upload, RotateCcw, Minus, Plus } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import {
  useSettings,
  DEFAULT_ACCENT,
  MAX_ACCENT_CHROMA,
  type ReadingTheme,
} from "@/context/SettingsContext";
import { useAudio } from "@/context/AudioContext";
import { RECITERS, reciterLabel } from "@/lib/reciters";
import { cn } from "@/lib/utils";
import ColorWheel from "@/components/ColorWheel";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/*
 * Settings controls, shared by the two settings surfaces:
 *  - the "Aa" reading panel (ReadingPanel.tsx), view-aware reading options;
 *  - app settings (AppSettingsContent below), opened from the navbar gear:
 *    theme, accent, language and backup.
 * Reciter / auto-scroll live on the audio player, tajweed on the reader toolbar.
 */

const THEME_SWATCHES: { id: ReadingTheme; bg: string; ink: string; key: string }[] = [
  { id: "dark", bg: "#131316", ink: "#ececee", key: "themeDark" },
  { id: "sepia", bg: "#f5efe2", ink: "#3b2f22", key: "themeSepia" },
  { id: "light", bg: "#fbfbfc", ink: "#1c1c20", key: "themeLight" },
];

const ACCENT_PRESETS = [
  { h: 28, c: 0.13 },
  { h: 70, c: 0.12 },
  { h: 215, c: 0.11 },
  { h: 262, c: 0.13 },
  { h: 330, c: 0.12 },
];

const FONT_MIN = 18;
const FONT_MAX = 60;
const FONT_STEP = 2;

const segment = "rounded-lg transition-[background-color,color] duration-150";
const segmentIdle = "bg-ink/[0.04] text-ink-3 hover:text-ink hover:bg-ink/[0.07]";
const segmentActive = "bg-accent-soft text-ink";

/** One compact settings line: label at the start, control at the end. */
export function Row({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 min-h-9", className)}>
      <span className="text-[13px] text-ink-2 font-english shrink-0">{label}</span>
      <div className="flex items-center gap-1.5 min-w-0">{children}</div>
    </div>
  );
}

export function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] text-ink-3 font-english mb-0.5">{children}</p>;
}

export function ThemePicker() {
  const { theme, setTheme } = useSettings();
  const t = useTranslations("settings");
  return (
    <div className="inline-flex gap-1" role="radiogroup" aria-label={t("theme")}>
      {THEME_SWATCHES.map((sw) => {
        const active = theme === sw.id;
        return (
          <button
            key={sw.id}
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(sw.id)}
            className={cn(segment, "h-8 inline-flex items-center gap-1.5 ps-1.5 pe-2 text-xs font-english", active ? segmentActive : segmentIdle)}
          >
            <span
              aria-hidden="true"
              className="size-5 rounded-md shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] inline-flex items-center justify-center text-[10px] font-english font-semibold"
              style={{ backgroundColor: sw.bg, color: sw.ink }}
            >
              A
            </span>
            {t(sw.key)}
          </button>
        );
      })}
    </div>
  );
}

function sameAccent(a: { h: number; c: number }, b: { h: number; c: number }) {
  return Math.abs(a.h - b.h) < 0.5 && Math.abs(a.c - b.c) < 0.002;
}

export function AccentPicker() {
  const { accent, setAccent } = useSettings();
  const t = useTranslations("settings");
  const [wheelOpen, setWheelOpen] = useState(false);
  const current = accent === "default" ? DEFAULT_ACCENT : accent;
  const isPreset = accent === "default" || ACCENT_PRESETS.some((p) => sameAccent(p, current));
  const dot = "size-6 rounded-full transition-[box-shadow] duration-150";
  const ring = "ring-2 ring-offset-2 ring-offset-surface ring-ink/60";

  return (
    <div className="space-y-2">
      <Row label={t("accent")}>
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label={t("accent")}>
          <button
            role="radio"
            aria-checked={accent === "default"}
            aria-label={t("accentDefault")}
            title={t("accentDefault")}
            onClick={() => setAccent("default")}
            className={cn(dot, accent === "default" && ring)}
            style={{ backgroundColor: `oklch(var(--accent-l) ${DEFAULT_ACCENT.c} ${DEFAULT_ACCENT.h})` }}
          />
          {ACCENT_PRESETS.map((p) => {
            const active = accent !== "default" && sameAccent(p, current);
            return (
              <button
                key={p.h}
                role="radio"
                aria-checked={active}
                aria-label={`${t("accent")} ${p.h}°`}
                onClick={() => setAccent(p)}
                className={cn(dot, active && ring)}
                style={{ backgroundColor: `oklch(var(--accent-l) ${p.c} ${p.h})` }}
              />
            );
          })}
          <button
            type="button"
            aria-expanded={wheelOpen}
            aria-label={t("moreColours")}
            title={t("moreColours")}
            onClick={() => setWheelOpen((v) => !v)}
            className={cn(dot, "relative", !isPreset && ring)}
            style={{ background: "conic-gradient(from 90deg, oklch(0.72 0.14 0), oklch(0.72 0.14 90), oklch(0.72 0.14 180), oklch(0.72 0.14 270), oklch(0.72 0.14 360))" }}
          >
            {!isPreset && <span aria-hidden="true" className="absolute inset-1.5 rounded-full bg-accent" />}
          </button>
        </div>
      </Row>
      {wheelOpen && (
        <div className="flex items-center gap-3 ps-0.5">
          <ColorWheel
            hue={current.h}
            chroma={current.c}
            maxChroma={MAX_ACCENT_CHROMA}
            onChange={(h, c) => setAccent({ h, c })}
            label={t("accentCustom")}
            size={88}
          />
          <p className="text-[12px] text-ink-3 font-english text-pretty">{t("accentHintShort")}</p>
        </div>
      )}
    </div>
  );
}

export function FontSizeControl({ label }: { label?: string } = {}) {
  const { fontSize, setFontSize } = useSettings();
  const t = useTranslations("settings");
  const step = (dir: 1 | -1) => setFontSize(Math.min(FONT_MAX, Math.max(FONT_MIN, fontSize + dir * FONT_STEP)));
  const btn = cn(segment, segmentIdle, "size-8 inline-flex items-center justify-center disabled:opacity-40 disabled:pointer-events-none");
  return (
    <Row label={label ?? t("fontSize")}>
      <button type="button" onClick={() => step(-1)} disabled={fontSize <= FONT_MIN} aria-label={t("smaller")} className={btn}>
        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <span className="w-12 text-center text-[13px] text-ink font-english tabular-nums" aria-live="polite">
        {fontSize}px
      </span>
      <button type="button" onClick={() => step(1)} disabled={fontSize >= FONT_MAX} aria-label={t("larger")} className={btn}>
        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </Row>
  );
}

export function ToggleRow({
  title,
  hint,
  checked,
  onChange,
  showHint = false,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Show the hint as a second line instead of only as a tooltip. */
  showHint?: boolean;
}) {
  return (
    <label className="flex items-center justify-between gap-3 min-h-9 py-1 cursor-pointer" title={hint}>
      <span className="min-w-0">
        <span className="block text-[13px] text-ink-2 font-english">{title}</span>
        {showHint && hint && <span className="block text-[11px] text-ink-3 font-english text-pretty">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </label>
  );
}

export function ReadingToggles() {
  const { showTranslation, setShowTranslation, autoScroll, setAutoScroll, showTajweed, setShowTajweed } = useSettings();
  const t = useTranslations("settings");
  return (
    <div>
      <ToggleRow title={t("showTranslation")} checked={showTranslation} onChange={setShowTranslation} />
      <ToggleRow title={t("autoScroll")} hint={t("autoScrollHint")} checked={autoScroll} onChange={setAutoScroll} />
      <ToggleRow title={t("tajweed")} hint={t("tajweedHint")} checked={showTajweed} onChange={setShowTajweed} />
    </div>
  );
}

export function ReciterSelect() {
  const { reciterId, setReciterId } = useAudio();
  const tAudio = useTranslations("audio");
  const locale = useLocale();
  const isArabicLocale = locale === "ar";
  return (
    <Row label={tAudio("reciter")}>
      <Select value={String(reciterId)} onValueChange={(v) => setReciterId(Number(v))}>
        <SelectTrigger className="h-8 w-[12.5rem] max-w-full px-2.5 text-[13px] bg-ink/[0.04] border-transparent shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RECITERS.map((reciter) => (
            <SelectItem key={reciter.id} value={String(reciter.id)}>
              {reciterLabel(reciter, isArabicLocale)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Row>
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
  "quran-repeat-mode",
  "quran-theme",
  "quran-accent",
  "quran-tajweed",
  "quran-focus",
  "quran-index-panel",
  "quran-translation-panel",
  "quran-translation-id",
  "quran-tafsir-id",
  "quran-bookmarks-order",
  "quran-recent-searches",
] as const;

const smallButton =
  "h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-english transition-colors duration-150";
const quietButton = cn(smallButton, "text-ink-3 hover:text-ink hover:bg-ink/5");

/**
 * Export / import a JSON backup of bookmarks, progress and preferences; reset
 * preferences (after an inline confirmation that replaces the row).
 */
export function DataControls() {
  const { resetSettings } = useSettings();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = useTranslations("settings");
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);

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

  if (confirming) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-h-9" role="group" aria-label={t("resetConfirm")}>
        <span className="text-[13px] text-ink-2 font-english me-auto">{t("resetConfirm")}</span>
        <div className="flex items-center gap-1">
          <button
            ref={cancelRef}
            autoFocus
            onClick={() => {
              setConfirming(false);
              requestAnimationFrame(() => resetRef.current?.focus());
            }}
            className={quietButton}
          >
            {t("cancel")}
          </button>
          <button
            onClick={() => {
              resetSettings();
              setConfirming(false);
              toast(t("resetDone"));
            }}
            className={cn(smallButton, "text-ink font-medium bg-ink/[0.06] hover:bg-ink/10")}
          >
            {t("reset")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 min-h-9 -ms-2.5" title={t("backupHint")}>
      <button onClick={handleExport} className={quietButton}>
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {t("export")}
      </button>
      <button onClick={() => fileInputRef.current?.click()} className={quietButton}>
        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
        {t("import")}
      </button>
      <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
      <button ref={resetRef} onClick={() => setConfirming(true)} className={cn(quietButton, "ms-auto -me-2.5")}>
        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        {t("reset")}
      </button>
    </div>
  );
}

const LOCALES = [
  { code: "en", label: "English", short: "EN" },
  { code: "ar", label: "عربي", short: "عربي" },
  { code: "tr", label: "Türkçe", short: "TR" },
] as const;

/** Interface language as a compact segmented control (same switch as LanguageSwitcher). */
export function LanguagePicker() {
  const t = useTranslations("settings");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Row label={t("language")}>
      <div className="inline-flex gap-1" role="radiogroup" aria-label={t("language")}>
        {LOCALES.map((l) => {
          const active = l.code === locale;
          return (
            <button
              key={l.code}
              role="radio"
              aria-checked={active}
              aria-label={l.label}
              title={l.label}
              lang={l.code}
              onClick={() => {
                if (!active) router.replace(pathname, { locale: l.code });
              }}
              className={cn(
                segment,
                "h-8 min-w-10 px-2.5 text-xs font-english",
                active ? segmentActive : segmentIdle
              )}
            >
              {l.short}
            </button>
          );
        })}
      </div>
    </Row>
  );
}

/**
 * App-wide settings (navbar gear, the non-reader Settings tab, and the
 * reading panel's "App settings" drill-in): theme, accent, language, backup.
 * Sized for a ~20rem popover; the accent wheel grows it rather than scrolling.
 */
export function AppSettingsContent() {
  const t = useTranslations("settings");
  return (
    <div>
      <Row label={t("theme")}>
        <ThemePicker />
      </Row>
      <AccentPicker />
      <LanguagePicker />
      <div className="mt-3">
        <GroupLabel>{t("backup")}</GroupLabel>
        <DataControls />
      </div>
    </div>
  );
}

/** @deprecated Kept for older imports; app settings now live in AppSettingsContent. */
export const SettingsContent = AppSettingsContent;
