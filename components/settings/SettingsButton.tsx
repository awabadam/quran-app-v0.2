"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useReadingNav } from "@/components/Navbar";
import { AppSettingsContent } from "./SettingsControls";
import { useIsDesktop } from "./useIsDesktop";
import { cn } from "@/lib/utils";

/**
 * App settings (theme, accent, language, backup) behind the navbar gear.
 * Desktop: a popover anchored to the button. Mobile: opens the shared bottom
 * sheet (SettingsSheet, mounted in the Navbar). Reading options live in the
 * "Aa" panel (ReadingPanel.tsx), audio options on the player.
 */
export default function SettingsButton({
  side = "top",
  className,
  showLabel = false,
}: {
  side?: "top" | "bottom";
  className?: string;
  showLabel?: boolean;
}) {
  const t = useTranslations("settings");
  const readingNav = useReadingNav();
  const desktop = useIsDesktop();
  const [open, setOpen] = useState(false);

  const button = (
    <button
      type="button"
      aria-label={t("title")}
      title={t("title")}
      aria-haspopup="dialog"
      aria-expanded={desktop ? undefined : readingNav?.settingsOpen ?? false}
      onClick={desktop ? undefined : () => readingNav?.setSettingsOpen(true)}
      className={cn(
        "h-8 inline-flex items-center justify-center gap-1.5 shrink-0 rounded-lg text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150",
        showLabel ? "px-2.5 text-xs font-english" : "w-8",
        className
      )}
    >
      <Settings2 className="w-4 h-4" aria-hidden="true" />
      {showLabel && <span>{t("title")}</span>}
    </button>
  );

  if (!desktop) return button;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        side={side}
        align="end"
        // From the header, clear its bottom border rather than sitting on it.
        sideOffset={side === "bottom" ? 14 : 10}
        collisionPadding={12}
        className="w-[min(20rem,calc(100vw-2rem))] p-4 pt-3 border-0"
        aria-label={t("title")}
      >
        <AppSettingsContent />
      </PopoverContent>
    </Popover>
  );
}

/** Mobile app-settings sheet, mounted once (in the Navbar) and opened via context. */
export function SettingsSheet() {
  const t = useTranslations("settings");
  const readingNav = useReadingNav();
  if (!readingNav) return null;
  return (
    <Sheet open={readingNav.settingsOpen} onOpenChange={readingNav.setSettingsOpen}>
      <SheetContent side="bottom" aria-describedby={undefined} className="max-h-[90dvh] border-0 md:hidden">
        <div className="h-[3.75rem] ps-4 pe-14 flex items-center shrink-0">
          <SheetTitle className="text-sm font-medium">{t("title")}</SheetTitle>
        </div>
        <div className="px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <AppSettingsContent />
        </div>
      </SheetContent>
    </Sheet>
  );
}
