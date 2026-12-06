"use client";

import { useRef } from "react";
import { Download, Upload, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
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
import { PageShell, PageHeader } from "@/components/PageShell";
import ColorWheel from "@/components/ColorWheel";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

/** One titled group. Sections are separated by hairlines, not boxed. */
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-5 py-8 border-t border-line first:border-t-0 first:pt-2 md:grid-cols-[11rem_1fr] md:gap-10">
      <h2 id={id} className="text-sm font-medium text-ink font-english">
        {title}
      </h2>
      <div className="min-w-0 space-y-6">{children}</div>
    </section>
  );
}

function Field({ label, aside, children }: { label: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-ink-3 font-english">{label}</span>
        {aside}
      </div>
      {children}
    </div>
  );
}

function ToggleRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm text-ink font-english">{title}</span>
        <span className="block text-[13px] text-ink-3 font-english text-pretty">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </label>
  );
}

export default function SettingsPage() {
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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = useTranslations("settings");
  const tAudio = useTranslations("audio");
  const locale = useLocale();
  const isArabicLocale = locale === "ar";

  const custom = accent === "default" ? DEFAULT_ACCENT : accent;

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
    <PageShell size="wide">
      <div className="mx-auto max-w-3xl">
        <PageHeader title={t("title")} subtitle={t("subtitle")} />

        <div className="mt-6">
          {/* ── Appearance ── */}
          <Section id="settings-appearance" title={t("appearance")}>
            <Field label={t("theme")}>
              <div className="grid grid-cols-3 gap-2 max-w-md" role="radiogroup" aria-label={t("theme")}>
                {THEME_SWATCHES.map((sw) => {
                  const active = theme === sw.id;
                  return (
                    <button
                      key={sw.id}
                      role="radio"
                      aria-checked={active}
                      onClick={() => setTheme(sw.id)}
                      className={cn(optionBase, "p-2 text-center", active ? optionActive : optionIdle)}
                    >
                      <span
                        className="flex h-12 items-center justify-center rounded-lg border border-black/10 font-Scheherazade_New text-xl"
                        style={{ backgroundColor: sw.bg, color: sw.ink }}
                        aria-hidden="true"
                      >
                        بِسْمِ
                      </span>
                      <span className={cn("mt-1.5 block text-xs font-english", active ? "text-ink font-medium" : "text-ink-3")}>
                        {t(sw.key)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label={t("accent")}>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <ColorWheel
                  hue={custom.h}
                  chroma={custom.c}
                  maxChroma={MAX_ACCENT_CHROMA}
                  onChange={(h, c) => setAccent({ h, c })}
                  label={t("accentCustom")}
                />
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("accent")}>
                    <button
                      role="radio"
                      aria-checked={accent === "default"}
                      onClick={() => setAccent("default")}
                      className={cn(
                        optionBase,
                        "h-9 px-3 inline-flex items-center gap-2 text-sm font-english",
                        accent === "default" ? cn(optionActive, "text-ink") : cn(optionIdle, "text-ink-2")
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="size-3.5 rounded-full"
                        style={{ backgroundColor: `oklch(var(--accent-l) ${DEFAULT_ACCENT.c} ${DEFAULT_ACCENT.h})` }}
                      />
                      {t("accentDefault")}
                    </button>
                    <span
                      className={cn(
                        "h-9 px-3 inline-flex items-center gap-2 rounded-xl border text-sm font-english",
                        accent !== "default" ? "border-accent-line bg-accent-soft text-ink" : "border-transparent text-ink-4"
                      )}
                    >
                      <span aria-hidden="true" className="size-3.5 rounded-full bg-accent" />
                      {t("accentCustom")}
                    </span>
                  </div>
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
            </Field>
          </Section>

          {/* ── Reading ── */}
          <Section id="settings-reading" title={t("reading")}>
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
            </Field>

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

            <div className="space-y-3 max-w-md">
              <ToggleRow
                title={t("englishTranslation")}
                hint={t("saheehInternational")}
                checked={showTranslation}
                onChange={setShowTranslation}
              />
              <ToggleRow
                title={t("autoScroll")}
                hint={t("autoScrollHint")}
                checked={autoScroll}
                onChange={setAutoScroll}
              />
            </div>
          </Section>

          {/* ── Audio ── */}
          <Section id="settings-audio" title={t("audio")}>
            <Field label={tAudio("reciter")}>
              <Select value={String(reciterId)} onValueChange={(v) => setReciterId(Number(v))}>
                <SelectTrigger className="w-full max-w-md p-3 h-auto bg-surface border-line">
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
          </Section>

          {/* ── Data ── */}
          <Section id="settings-data" title={t("data")}>
            <p className="text-[13px] text-ink-3 font-english text-pretty max-w-md">{t("backupHint")}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" />
                <span>{t("export")}</span>
              </Button>
              <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-3.5 h-3.5" />
                <span>{t("import")}</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  resetSettings();
                  toast(t("resetDone"));
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t("reset")}</span>
              </Button>
            </div>
          </Section>
        </div>
      </div>
    </PageShell>
  );
}
