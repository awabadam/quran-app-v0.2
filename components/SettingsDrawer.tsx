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
import { useSettings } from "@/context/SettingsContext";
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
            <SlidersHorizontal className="w-4 h-4 text-white/45" />
            <div>
              <SheetTitle>{t("title")}</SheetTitle>
              <SheetDescription className="sr-only">
                Reading typography, layout, translation, reciter, and backup preferences
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6 scrollbar-thin">
          {/* Font Size */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs text-white/45 font-english">
                {t("fontSize")}
              </h3>
              <span className="text-xs text-white/45 font-english tabular-nums">{fontSize}px</span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {fontSizePresets.map((preset) => (
                <button
                  key={preset.value}
                  onClick={() => setFontSize(preset.value)}
                  className={`py-1.5 rounded-lg text-xs font-english transition-all duration-200
                    ${
                      fontSize === preset.value
                        ? "bg-white/[0.08] text-white font-medium"
                        : "bg-white/[0.03] text-white/45 hover:bg-white/[0.06] hover:text-white border border-white/[0.06]"
                    }`}
                >
                  {preset.label}
                </button>
              ))}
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
            <div className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.06] text-center space-y-1.5">
              <p
                dir="rtl"
                className="font-Scheherazade_New text-gray-100"
                style={{ fontSize: `${Math.min(fontSize, 42)}px`, lineHeight: "2" }}
              >
                بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
              </p>
              {showTranslation && (
                <p className="text-[11px] text-white/45 font-english">
                  In the name of Allah, the Entirely Merciful, the Especially Merciful.
                </p>
              )}
            </div>
          </div>

          <Separator />

          {/* Reading Mode */}
          <div className="space-y-3">
            <h3 className="text-xs text-white/45 font-english">
              {t("layout")}
            </h3>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setReadingMode("flow")}
                className={`p-3 rounded-xl border transition-all duration-200 text-center
                  ${
                    readingMode === "flow"
                      ? "bg-white/[0.08] border-white/[0.12]"
                      : "bg-white/[0.025] border-white/[0.06] hover:border-white/[0.1]"
                  }`}
              >
                <div className="flex justify-center mb-2">
                  <div
                    className={`w-8 h-10 rounded border flex flex-col items-center justify-center gap-0.5 p-1
                    ${readingMode === "flow" ? "border-white/40" : "border-white/15"}`}
                  >
                    <div className={`h-px w-full rounded ${readingMode === "flow" ? "bg-white/70" : "bg-white/20"}`} />
                    <div className={`h-px w-3/4 rounded ${readingMode === "flow" ? "bg-white/70" : "bg-white/20"}`} />
                    <div className={`h-px w-full rounded ${readingMode === "flow" ? "bg-white/70" : "bg-white/20"}`} />
                    <div className={`h-px w-1/2 rounded ${readingMode === "flow" ? "bg-white/70" : "bg-white/20"}`} />
                  </div>
                </div>
                <p
                  className={`text-xs font-english ${
                    readingMode === "flow" ? "text-white font-medium" : "text-white/45"
                  }`}
                >
                  {t("flow")}
                </p>
              </button>

              <button
                onClick={() => setReadingMode("line")}
                className={`p-3 rounded-xl border transition-all duration-200 text-center
                  ${
                    readingMode === "line"
                      ? "bg-white/[0.08] border-white/[0.12]"
                      : "bg-white/[0.025] border-white/[0.06] hover:border-white/[0.1]"
                  }`}
              >
                <div className="flex justify-center mb-2">
                  <div
                    className={`w-8 h-10 rounded border flex flex-col justify-center gap-1 px-1
                    ${readingMode === "line" ? "border-white/40" : "border-white/15"}`}
                  >
                    <div className={`h-px w-full rounded ${readingMode === "line" ? "bg-white/70" : "bg-white/20"}`} />
                    <div className={`h-px w-full rounded ${readingMode === "line" ? "bg-white/70" : "bg-white/20"}`} />
                    <div className={`h-px w-full rounded ${readingMode === "line" ? "bg-white/70" : "bg-white/20"}`} />
                  </div>
                </div>
                <p
                  className={`text-xs font-english ${
                    readingMode === "line" ? "text-white font-medium" : "text-white/45"
                  }`}
                >
                  {t("line")}
                </p>
              </button>

              <button
                onClick={() => setReadingMode("spread")}
                className={`p-3 rounded-xl border transition-all duration-200 text-center
                  ${
                    readingMode === "spread"
                      ? "bg-white/[0.08] border-white/[0.12]"
                      : "bg-white/[0.025] border-white/[0.06] hover:border-white/[0.1]"
                  }`}
              >
                <div className="flex justify-center gap-0.5 mb-2">
                  <div
                    className={`w-4 h-10 rounded-l border border-r-0 p-0.5 flex flex-col gap-0.5
                    ${readingMode === "spread" ? "border-white/40" : "border-white/15"}`}
                  >
                    <div className={`h-px w-full rounded ${readingMode === "spread" ? "bg-white/70" : "bg-white/20"}`} />
                    <div className={`h-px w-2/3 rounded ${readingMode === "spread" ? "bg-white/70" : "bg-white/20"}`} />
                  </div>
                  <div
                    className={`w-4 h-10 rounded-r border border-l-0 p-0.5 flex flex-col gap-0.5
                    ${readingMode === "spread" ? "border-white/40" : "border-white/15"}`}
                  >
                    <div className={`h-px w-full rounded ${readingMode === "spread" ? "bg-white/70" : "bg-white/20"}`} />
                    <div className={`h-px w-2/3 rounded ${readingMode === "spread" ? "bg-white/70" : "bg-white/20"}`} />
                  </div>
                </div>
                <p
                  className={`text-xs font-english ${
                    readingMode === "spread" ? "text-white font-medium" : "text-white/45"
                  }`}
                >
                  {t("spread")}
                </p>
              </button>
            </div>
          </div>

          <Separator />

          {/* Reading & Audio Toggles */}
          <div className="space-y-2.5">
            <h3 className="text-xs text-white/45 font-english">
              {t("translation")}
            </h3>
            <div className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/80 font-english text-start truncate">
                  {t("englishTranslation")}
                </p>
                <p className="text-[11px] text-white/40 font-english text-start truncate">
                  {t("saheehInternational")}
                </p>
              </div>
              <Switch
                checked={showTranslation}
                onCheckedChange={setShowTranslation}
                aria-label={t("englishTranslation")}
              />
            </div>

            <div className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/80 font-english text-start truncate">
                  Auto-scroll with audio
                </p>
                <p className="text-[11px] text-white/40 font-english text-start truncate">
                  Follow active verse in Flow view
                </p>
              </div>
              <Switch
                checked={autoScroll}
                onCheckedChange={setAutoScroll}
                aria-label="Auto-scroll with audio"
              />
            </div>
          </div>

          <Separator />

          {/* Reciter Selector */}
          <div className="space-y-2.5">
            <h3 className="text-xs text-white/45 font-english">
              {tAudio("reciter")}
            </h3>
            <Select
              value={String(reciterId)}
              onValueChange={(v) => setReciterId(Number(v))}
            >
              <SelectTrigger className="w-full p-3 h-auto bg-white/[0.025] border-white/[0.06]">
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
          </div>

          <Separator />

          {/* Data Backup & Reset */}
          <div className="space-y-2.5">
            <h3 className="text-xs text-white/45 font-english">
              Data &amp; Backup
            </h3>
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
              className="w-full text-white/40 hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset reading settings</span>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
