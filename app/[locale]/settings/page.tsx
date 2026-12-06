"use client";

import { useRef } from "react";
import { Download, Upload, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useSettings } from "@/context/SettingsContext";
import { PageShell, PageHeader } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import {
  Field,
  ThemePicker,
  AccentPicker,
  FontSizeControl,
  LayoutPicker,
  ReadingToggles,
  ReciterSelect,
} from "@/components/settings/SettingsControls";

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

export default function SettingsPage() {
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
    <PageShell size="wide">
      <div className="mx-auto max-w-3xl">
        <PageHeader title={t("title")} subtitle={t("subtitle")} />

        <div className="mt-6">
          {/* ── Appearance ── */}
          <Section id="settings-appearance" title={t("appearance")}>
            <Field label={t("theme")}>
              <ThemePicker />
            </Field>
            <Field label={t("accent")}>
              <AccentPicker />
            </Field>
          </Section>

          {/* ── Reading ── */}
          <Section id="settings-reading" title={t("reading")}>
            <FontSizeControl />
            <LayoutPicker />
            <ReadingToggles />
          </Section>

          {/* ── Audio ── */}
          <Section id="settings-audio" title={t("audio")}>
            <ReciterSelect />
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
