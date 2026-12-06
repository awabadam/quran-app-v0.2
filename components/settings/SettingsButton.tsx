"use client";

import { useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useReadingNav } from "@/components/Navbar";
import { SettingsContent } from "./SettingsControls";
import { cn } from "@/lib/utils";

function useIsDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

/**
 * The one way into settings. Desktop: a popover anchored to the button
 * (opening upward from the player). Mobile: opens the shared bottom sheet.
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
        className="w-[min(40rem,calc(100vw-2rem))] p-0 overflow-hidden"
        aria-label={t("title")}
      >
        <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto scrollbar-thin p-4">
          <SettingsContent />
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Mobile settings sheet, mounted once (in the Navbar) and opened via context. */
export function SettingsSheet() {
  const t = useTranslations("settings");
  const readingNav = useReadingNav();
  if (!readingNav) return null;
  return (
    <Sheet open={readingNav.settingsOpen} onOpenChange={readingNav.setSettingsOpen}>
      <SheetContent side="bottom" className="max-h-[85dvh] p-0 md:hidden flex flex-col">
        <SheetHeader className="px-4 pt-4 pb-3 border-b border-line text-start">
          <SheetTitle className="text-sm font-medium text-ink font-english">{t("title")}</SheetTitle>
          <SheetDescription className="sr-only">{t("subtitle")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <SettingsContent />
        </div>
      </SheetContent>
    </Sheet>
  );
}
