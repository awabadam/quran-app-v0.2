"use client";

import { useState } from "react";
import { Share2, Type, Image as ImageIcon, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { shareImage, shareText, type ShareOutcome } from "@/lib/share";
import { cn } from "@/lib/utils";

/** Runs a share and tells the user what happened. Shared by ShareMenu and inline share rows. */
export function useShareActions({
  text,
  title,
  makeImage,
  filename,
}: {
  text: string;
  title?: string;
  makeImage: () => Promise<Blob>;
  filename: string;
}) {
  const t = useTranslations("share");
  const [busy, setBusy] = useState<"text" | "image" | null>(null);

  const report = (outcome: ShareOutcome) => {
    if (outcome === "copied") toast.success(t("copiedText"));
    if (outcome === "downloaded") toast.success(t("downloadedImage"));
  };

  const run = async (kind: "text" | "image") => {
    if (busy) return;
    setBusy(kind);
    try {
      report(kind === "text" ? await shareText(text, title) : await shareImage(makeImage, filename, text));
    } catch {
      toast.error(t("failed"));
    } finally {
      setBusy(null);
    }
  };

  return { busy, shareAsText: () => run("text"), shareAsImage: () => run("image") };
}

const itemClass =
  "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-english text-ink-2 hover:bg-ink/5 hover:text-ink disabled:opacity-50 transition-colors duration-150 text-start";

/** A plain "Share" button that asks: as text, or as an image. */
export default function ShareMenu({
  text,
  title,
  makeImage,
  filename,
  className,
}: {
  text: string;
  title?: string;
  makeImage: () => Promise<Blob>;
  filename: string;
  className?: string;
}) {
  const t = useTranslations("share");
  const [open, setOpen] = useState(false);
  const { busy, shareAsText, shareAsImage } = useShareActions({ text, title, makeImage, filename });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="secondary" className={className} aria-haspopup="menu">
          {busy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{t("share")}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="w-52 p-1">
        <div role="menu" aria-label={t("share")}>
          <button
            role="menuitem"
            className={itemClass}
            disabled={!!busy}
            onClick={async () => {
              await shareAsText();
              setOpen(false);
            }}
          >
            <Type className="w-4 h-4 text-ink-3" aria-hidden="true" />
            {t("asText")}
          </button>
          <button
            role="menuitem"
            className={cn(itemClass)}
            disabled={!!busy}
            onClick={async () => {
              await shareAsImage();
              setOpen(false);
            }}
          >
            {busy === "image" ? (
              <Loader2 className="w-4 h-4 text-ink-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <ImageIcon className="w-4 h-4 text-ink-3" aria-hidden="true" />
            )}
            {busy === "image" ? t("making") : t("asImage")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
