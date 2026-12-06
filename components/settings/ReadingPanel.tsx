"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { useSettings, type ReadingMode } from "@/context/SettingsContext";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { AppSettingsContent, FontSizeControl, Row, ThemePicker, ToggleRow } from "./SettingsControls";
import { DrillHeader, ResourceList, ResourceRow } from "./ResourcePicker";
import { useIsDesktop } from "./useIsDesktop";

/*
 * The "Aa" reading panel: what changes the page you're reading, next to it.
 * Rows depend on the layout (flow = Pages, line = Lines, spread = Book).
 * Long lists (translation, tafsir) and app settings open as drill-in views
 * that replace the panel's content, so the panel itself never scrolls.
 */

export type ReadingPanelView = "root" | "translations" | "tafsirs" | "app";

export function ReadingPanelContent({
  mode,
  view: viewProp,
  onViewChange,
  onOpenAppSettings,
  listClassName = "h-[min(22rem,50dvh)]",
}: {
  mode: ReadingMode;
  /** Controlled view (optional); uncontrolled when omitted. */
  view?: ReadingPanelView;
  onViewChange?: (v: ReadingPanelView) => void;
  /** Open app settings elsewhere; by default they open as a drill-in here. */
  onOpenAppSettings?: () => void;
  /** Height of the drill-in catalogue list (it scrolls inside, the panel doesn't). */
  listClassName?: string;
}) {
  const t = useTranslations("settings");
  const { showTranslation, setShowTranslation } = useSettings();
  const [ownView, setOwnView] = useState<ReadingPanelView>("root");
  const view = viewProp ?? ownView;
  const setView = (v: ReadingPanelView) => {
    if (viewProp === undefined) setOwnView(v);
    onViewChange?.(v);
  };

  // Back to the root view: return focus to the row that opened the drill-in.
  const triggers = useRef<Partial<Record<ReadingPanelView, HTMLButtonElement | null>>>({});
  const cameFrom = useRef<ReadingPanelView | null>(null);
  const prevView = useRef(view);
  useEffect(() => {
    if (view === "root" && prevView.current !== "root") cameFrom.current = prevView.current;
    prevView.current = view;
    if (view === "root" && cameFrom.current) {
      triggers.current[cameFrom.current]?.focus({ preventScroll: true });
      cameFrom.current = null;
    }
  }, [view]);

  const back = () => setView("root");

  if (view === "translations" || view === "tafsirs") {
    return (
      <div>
        <DrillHeader title={view === "translations" ? t("translation") : t("tafsir")} onBack={back} />
        <ResourceList kind={view} onDone={back} listClassName={listClassName} />
      </div>
    );
  }

  if (view === "app") {
    return (
      <div>
        <DrillHeader title={t("appSettings")} onBack={back} autoFocus />
        <AppSettingsContent />
      </div>
    );
  }

  return (
    <div>
      <Row label={t("theme")}>
        <ThemePicker />
      </Row>
      {/* Pages and Book fit the text to the page, so the size is only a ceiling there. */}
      <FontSizeControl label={mode === "line" ? t("textSize") : t("maxTextSize")} />

      <div className="mt-3">
        {/* Every layout: Book and Pages show it in the word details. */}
        <ResourceRow
          kind="translations"
          ref={(el) => {
            triggers.current.translations = el;
          }}
          onOpen={() => setView("translations")}
        />
        {mode !== "spread" && (
          <ToggleRow
            title={t("translationText")}
            hint={t("translationTextHint")}
            showHint
            checked={showTranslation}
            onChange={setShowTranslation}
          />
        )}
        {mode === "line" && (
          <ResourceRow
            kind="tafsirs"
            ref={(el) => {
              triggers.current.tafsirs = el;
            }}
            onOpen={() => setView("tafsirs")}
          />
        )}
      </div>

      <button
        type="button"
        ref={(el) => {
          triggers.current.app = el;
        }}
        onClick={() => (onOpenAppSettings ? onOpenAppSettings() : setView("app"))}
        className="mt-3 flex items-center justify-between gap-3 min-h-9 -mx-2 px-2 rounded-lg text-[13px] text-ink-3 hover:text-ink hover:bg-ink/[0.04] font-english transition-colors duration-150"
        style={{ width: "calc(100% + 1rem)" }}
      >
        {t("appSettings")}
        <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
      </button>
    </div>
  );
}

export function AaGlyph({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" dir="ltr" className={cn("font-english font-semibold leading-none tracking-tight", className)}>
      Aa
    </span>
  );
}

/**
 * Trigger for the reading panel. Popover below the button on ≥768px, bottom
 * sheet below that (and always for the mobile tab bar item).
 *  - variant "toolbar": ghost h-8 button, "Aa" + label (label hidden below md);
 *    `compact` makes it a 32×32 icon-only button (focus mode).
 *  - variant "tab": a mobile bottom-bar tab item.
 */
export function ReadingPanelButton({
  mode,
  variant = "toolbar",
  compact = false,
  className,
  open: openProp,
  onOpenChange: onOpenChangeProp,
}: {
  mode: ReadingMode;
  /** "sheet": no trigger of its own; opened by `open` (the phone reader menu). */
  variant?: "toolbar" | "tab" | "sheet";
  compact?: boolean;
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useTranslations("settings");
  const desktop = useIsDesktop();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = onOpenChangeProp ?? setOpenState;
  const [view, setView] = useState<ReadingPanelView>("root");
  const asPopover = desktop && variant === "toolbar";

  const onOpenChange = (v: boolean) => {
    if (v) setView("root");
    setOpen(v);
  };
  // Escape inside a drill-in steps back instead of closing the panel.
  const onEscapeKeyDown = (e: KeyboardEvent) => {
    if (view !== "root") {
      e.preventDefault();
      setView("root");
    }
  };

  const label = t("display");
  const trigger =
    variant === "sheet" ? null : variant === "tab" ? (
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => onOpenChange(true)}
        className={cn(
          "flex flex-1 flex-col items-center justify-center gap-1 h-full min-w-0 transition-colors duration-150",
          open ? "text-ink" : "text-ink-3 active:text-ink",
          className
        )}
      >
        <span className="h-5 inline-flex items-center">
          <AaGlyph className="text-[16px]" />
        </span>
        <span className="text-[11px] font-english truncate max-w-full px-1">{label}</span>
      </button>
    ) : (
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={asPopover ? undefined : () => onOpenChange(true)}
        className={cn(
          "h-8 inline-flex items-center justify-center shrink-0 rounded-lg text-xs font-english transition-colors duration-150",
          open ? "bg-ink/5 text-ink" : "text-ink-2 hover:text-ink hover:bg-ink/5",
          compact ? "w-8" : "gap-1.5 px-2 md:px-2.5",
          className
        )}
      >
        <AaGlyph className="text-[13px]" />
        {!compact && <span className="hidden md:inline">{label}</span>}
      </button>
    );

  if (asPopover) {
    return (
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          onEscapeKeyDown={onEscapeKeyDown}
          aria-label={label}
          className="w-[min(22rem,calc(100vw-2rem))] p-4 pt-3 border-0"
        >
          <ReadingPanelContent
            mode={mode}
            view={view}
            onViewChange={setView}
            listClassName="h-[min(22rem,calc(var(--radix-popover-content-available-height)-7.5rem))]"
          />
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <>
      {trigger}
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          aria-describedby={undefined}
          onEscapeKeyDown={onEscapeKeyDown}
          className="max-h-[90dvh] border-0"
        >
          <div className="h-[3.75rem] ps-4 pe-14 flex items-center shrink-0">
            <SheetTitle className="text-sm font-medium">{label}</SheetTitle>
          </div>
          <div className="px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <ReadingPanelContent
              mode={mode}
              view={view}
              onViewChange={setView}
              listClassName="h-[min(24rem,calc(90dvh-12rem))]"
            />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export default ReadingPanelButton;
