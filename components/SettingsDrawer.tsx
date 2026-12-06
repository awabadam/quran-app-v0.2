"use client";

import { useRef } from "react";
import {
  SlidersHorizontal,
  Download,
  Upload,
  RotateCcw,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useSettings, ACCENTS, type AccentColor, type ReadingTheme, type ReadingMode } from "@/context/SettingsContext";
import { cn } from "@/lib/utils";
import { useAudio } from "@/context/AudioContext";
import { RECITERS } from "@/lib/reciters";
import { useReadingNav } from "./Navbar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const THEME_SWATCHES: { id: ReadingTheme; bg: string; ink: string }[] = [
  { id: "dark", bg: "#131316", ink: "#ececee" },
  { id: "sepia", bg: "#f5efe2", ink: "#3b2f22" },
  { id: "light", bg: "#fbfbfc", ink: "#1c1c20" },
];

// Mid-lightness preview of each accent; the live value adapts per theme.
const ACCENT_SWATCH: Record<AccentColor, string> = {
  emerald: "oklch(0.64 0.15 162)",
  lapis: "oklch(0.6 0.14 258)",
  garnet: "oklch(0.6 0.16 18)",
  saffron: "oklch(0.7 0.13 72)",
  graphite: "oklch(0.55 0 0)",
};

const ACCENT_LABEL_KEY: Record<AccentColor, string> = {
  emerald: "accentEmerald",
  lapis: "accentLapis",
  garnet: "accentGarnet",
  saffron: "accentSaffron",
  graphite: "accentGraphite",
};

function LayoutGlyph({ mode, active }: { mode: ReadingMode; active: boolean }) {
  const rule = active ? "bg-ink/70" : "bg-ink/20";
  const frame = active ? "border-ink/40" : "border-ink/15";
  if (mode === "spread") {
    return (
      <div className="flex justify-center gap-0.5">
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
    <div className="flex justify-center">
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

const sectionLabel = "text-xs font-medium text-ink-3 font-english";
const optionBase =
  "rounded-xl border transition-[background-color,border-color,color] duration-150";
const optionIdle = "bg-surface border-line hover:border-line-strong";
const optionActive = "bg-accent-soft border-accent-line";

const BACKUP_KEYS = [
  "quran-bookmarks",
  "readingProgress",
  "athkar-streaks",
  "quran-font-size",
  "quran-reading-mode",
  "quran-show-translation",
  "quran-auto-scroll",
  "quran-reciter-id",
  "quran-playback-rate",
  "quran-theme",
  "quran-accent",
] as const;

export default function SettingsDrawer() {
  const {
    fontSize,
    setFontSize,
    readingMode,
    setReadingMode,
    showTranslation,
    setShowTranslation,
    autoScroll,
    setAutoScroll,
    theme,
    setTheme,
    accent,
    setAccent,
    resetSettings,
  } = useSettings();
  const { reciterId, setReciterId } = useAudio();
  const readingNav = useReadingNav();
  const isOpen = readingNav?.settingsOpen ?? false;
  const setIsOpen = readingNav?.setSettingsOpen ?? (() => {});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = useTranslations("settings");
  const tAudio = useTranslations("audio");
  const locale = useLocale();
  const isArabicLocale = locale === "ar";

  const fontSizePresets = [
    { label: "S", value: 22 },
    { label: "M", value: 28 },
    { label: "L", value: 36 },
    { label: "XL", value: 44 },
  ];

  const handleExport = () => {
    try {
      const payload: Record<string, string> = {};
      for (const key of BACKUP_KEYS) {
        const val = localStorage.getItem(key);
        if (val !== null) payload[key] = val;
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `quran-app-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Backup downloaded");
    } catch {
      toast.error("Failed to export backup");
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (typeof parsed !== "object" || parsed === null) {
        throw new Error("Invalid backup format");
      }
      for (const key of BACKUP_KEYS) {
        if (typeof parsed[key] === "string") {
          localStorage.setItem(key, parsed[key]);
        }
      }
      toast.success("Backup restored — reloading...");
      setTimeout(() => window.location.reload(), 600);
    } catch {
      toast.error("Invalid backup file");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent side="right" className="max-w-xs">
        <SheetHeader>
          <div className="flex items-center gap-2.5 pe-8">
            <SlidersHorizontal className="w-4 h-4 text-ink-3" />
            <div>
              <SheetTitle>{t("title")}</SheetTitle>
              <SheetDescription className="sr-only">
                Appearance, reading typography, layout, translation, reciter, and backup preferences
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6 scrollbar-thin">
          {/* Appearance: theme + accent */}
          <section className="space-y-3" aria-labelledby="settings-appearance">
            <h3 id="settings-appearance" className={sectionLabel}>
              {t("appearance")}
            </h3>

            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("theme")}>
              {THEME_SWATCHES.map((sw) => {
                const active = theme === sw.id;
                const label = t(sw.id === "dark" ? "themeDark" : sw.id === "sepia" ? "themeSepia" : "themeLight");
                return (
                  <button
                    key={sw.id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTheme(sw.id)}
                    className={cn(optionBase, "p-2 text-center", active ? optionActive : optionIdle)}
                  >
                    <span
                      className="flex h-10 items-center justify-center rounded-lg border border-black/10 font-Scheherazade_New text-lg"
                      style={{ backgroundColor: sw.bg, color: sw.ink }}
                      aria-hidden="true"
                    >
                      بِسْمِ
                    </span>
                    <span className={cn("mt-1.5 block text-xs font-english", active ? "text-ink font-medium" : "text-ink-3")}>
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-ink-3 font-english">{t("accent")}</span>
                <span className="text-xs text-ink-2 font-english">{t(ACCENT_LABEL_KEY[accent])}</span>
              </div>
              <div className="flex items-center gap-2.5" role="radiogroup" aria-label={t("accent")}>
                {ACCENTS.map((a) => {
                  const active = accent === a;
                  return (
                    <button
                      key={a}
                      role="radio"
                      aria-checked={active}
                      aria-label={t(ACCENT_LABEL_KEY[a])}
                      title={t(ACCENT_LABEL_KEY[a])}
                      onClick={() => setAccent(a)}
                      className={cn(
                        "relative size-8 rounded-full transition-transform duration-150 active:scale-95",
                        "ring-offset-2 ring-offset-bg",
                        active ? "ring-2 ring-ink/70" : "ring-1 ring-line hover:ring-line-strong"
                      )}
                      style={{ backgroundColor: ACCENT_SWATCH[a] }}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          <Separator />

          {/* Font Size */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={sectionLabel}>{t("fontSize")}</h3>
              <span className="text-xs text-ink-3 font-english tabular-nums">{fontSize}px</span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {fontSizePresets.map((preset) => {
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
              className="py-1.5"
            />

            {/* Live Typography Preview */}
            <div className="p-4 rounded-xl bg-surface border border-line text-center space-y-1.5">
              <p
                dir="rtl"
                lang="ar"
                className="font-Scheherazade_New text-ink"
                style={{ fontSize: `${Math.min(fontSize, 42)}px`, lineHeight: "2" }}
              >
                بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
              </p>
              {showTranslation && (
                <p className="text-[11px] text-ink-3 font-english">
                  In the name of Allah, the Entirely Merciful, the Especially Merciful.
                </p>
              )}
            </div>
          </section>

          <Separator />

          {/* Reading Mode */}
          <section className="space-y-3">
            <h3 className={sectionLabel}>{t("layout")}</h3>
            <div className="grid grid-cols-3 gap-2">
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
          </section>

          <Separator />

          {/* Reading & Audio Toggles */}
          <section className="space-y-2.5">
            <h3 className={sectionLabel}>{t("translation")}</h3>
            <div className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-surface border border-line">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink font-english text-start truncate">
                  {t("englishTranslation")}
                </p>
                <p className="text-[11px] text-ink-3 font-english text-start truncate">
                  {t("saheehInternational")}
                </p>
              </div>
              <Switch
                checked={showTranslation}
                onCheckedChange={setShowTranslation}
                aria-label={t("englishTranslation")}
              />
            </div>

            <div className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-surface border border-line">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink font-english text-start truncate">
                  Auto-scroll with audio
                </p>
                <p className="text-[11px] text-ink-3 font-english text-start truncate">
                  Follow active verse in Flow view
                </p>
              </div>
              <Switch
                checked={autoScroll}
                onCheckedChange={setAutoScroll}
                aria-label="Auto-scroll with audio"
              />
            </div>
          </section>

          <Separator />

          {/* Reciter Selector */}
          <section className="space-y-2.5">
            <h3 className={sectionLabel}>{tAudio("reciter")}</h3>
            <Select
              value={String(reciterId)}
              onValueChange={(v) => setReciterId(Number(v))}
            >
              <SelectTrigger className="w-full p-3 h-auto bg-surface border-line">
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
          </section>

          <Separator />

          {/* Data Backup & Reset */}
          <section className="space-y-2.5">
            <h3 className={sectionLabel}>Data &amp; backup</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="secondary" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </div>

            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                resetSettings();
                toast("Settings reset to defaults");
              }}
              className="w-full"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset reading settings</span>
            </Button>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
