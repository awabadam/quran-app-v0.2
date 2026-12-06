"use client";
import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Play, Share2, Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAudio } from "@/context/AudioContext";
import { Button } from "@/components/ui/button";

interface DailyVerse {
  text_uthmani: string;
  verse_key: string;
  chapter_id: number;
  translations?: { text: string }[];
}

interface HeroProps {
  dailyVerse?: DailyVerse;
  surahName?: string;
}

// === Canvas helpers for share image ===

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.stroke();
}

function drawOrnament(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;

  // Central diamond
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx - 8, cy);
  ctx.closePath();
  ctx.fill();

  // Side lines
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.moveTo(cx - 160, cy);
  ctx.lineTo(cx - 18, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 18, cy);
  ctx.lineTo(cx + 160, cy);
  ctx.stroke();

  // Dots
  ctx.globalAlpha = 0.5;
  for (const off of [-130, -90, -50, 50, 90, 130]) {
    ctx.beginPath();
    ctx.arc(cx + off, cy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export default function Hero({ dailyVerse, surahName }: HeroProps) {
  const t = useTranslations("hero");
  const tAudio = useTranslations("audio");
  const { playSurah, activeVerseKey, isPlaying } = useAudio();
  const [sharing, setSharing] = useState(false);
  const cleanTranslation =
    dailyVerse?.translations?.[0]?.text?.replace(/<[^>]*>/g, "") || "";

  const generateShareImage = useCallback(async (): Promise<Blob> => {
    const W = 1080;
    const H = 1920; // Story size 9:16
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;

    const arabicFont =
      '"Scheherazade New", "Traditional Arabic", "Arabic Typesetting", serif';
    const contentW = W - 200;

    // === Measure content to center vertically ===

    // Adaptive Arabic font
    let arabicSize = 52;
    ctx.font = `${arabicSize}px ${arabicFont}`;
    let arabicLines = wrapCanvasText(ctx, dailyVerse!.text_uthmani, contentW);
    while (arabicLines.length > 8 && arabicSize > 30) {
      arabicSize -= 4;
      ctx.font = `${arabicSize}px ${arabicFont}`;
      arabicLines = wrapCanvasText(ctx, dailyVerse!.text_uthmani, contentW);
    }
    const arabicLineH = Math.round(arabicSize * 1.9);

    // Translation
    ctx.font = "italic 24px system-ui, -apple-system, sans-serif";
    const transLines = cleanTranslation
      ? wrapCanvasText(
          ctx,
          `\u201C${cleanTranslation}\u201D`,
          contentW - 40
        )
      : [];
    const transLineH = 38;

    // Total content height for centering
    const labelH = 70; // "VERSE OF THE DAY" + gap
    const refH = 50; // Surah reference + gap
    const ornamentH = 30; // Top ornament + gap
    const arabicH = arabicLines.length * arabicLineH;
    const dividerGap = 70; // space + divider + space
    const transH = transLines.length > 0 ? transLines.length * transLineH : 0;
    const totalContentH =
      ornamentH + labelH + refH + arabicH + dividerGap + transH;
    const startY = (H - totalContentH) / 2;

    // === BACKGROUND ===
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#030a07");
    bg.addColorStop(0.3, "#081810");
    bg.addColorStop(0.5, "#0a1d16");
    bg.addColorStop(0.7, "#0b1420");
    bg.addColorStop(1, "#030a07");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Radial glow behind content
    const glow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 500);
    glow.addColorStop(0, "rgba(16, 185, 129, 0.07)");
    glow.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // === BORDERS ===
    const b = 36;
    ctx.strokeStyle = "rgba(16, 185, 129, 0.18)";
    ctx.lineWidth = 1.5;
    strokeRoundRect(ctx, b, b, W - b * 2, H - b * 2, 20);
    ctx.strokeStyle = "rgba(16, 185, 129, 0.07)";
    ctx.lineWidth = 1;
    strokeRoundRect(
      ctx,
      b + 14,
      b + 14,
      W - (b + 14) * 2,
      H - (b + 14) * 2,
      14
    );

    // === CORNER ORNAMENTS ===
    const corners: [number, number, number][] = [
      [b + 6, b + 6, 0],
      [W - b - 6, b + 6, Math.PI / 2],
      [W - b - 6, H - b - 6, Math.PI],
      [b + 6, H - b - 6, -Math.PI / 2],
    ];
    corners.forEach(([cx, cy, rot]) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.strokeStyle = "rgba(16, 185, 129, 0.3)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.lineTo(0, 0);
      ctx.lineTo(30, 0);
      ctx.stroke();
      ctx.fillStyle = "rgba(16, 185, 129, 0.3)";
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    const emerald = "#10b981";
    let y = startY;

    // === TOP ORNAMENT ===
    drawOrnament(ctx, W / 2, y, emerald);
    y += ornamentH + 10;

    // === "VERSE OF THE DAY" ===
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(16, 185, 129, 0.5)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t("verseOfTheDayCanvas"), W / 2, y);
    y += 50;

    // === SURAH REFERENCE ===
    const ref = surahName
      ? `${surahName} ${dailyVerse!.verse_key}`
      : dailyVerse!.verse_key;
    ctx.font = "500 28px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = emerald;
    ctx.fillText(ref, W / 2, y);
    y += refH + 10;

    // === ARABIC TEXT ===
    ctx.font = `${arabicSize}px ${arabicFont}`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.direction = "rtl";
    ctx.textBaseline = "top";
    arabicLines.forEach((line, i) => {
      ctx.fillText(line, W / 2, y + i * arabicLineH);
    });
    y += arabicH + 35;

    // === DIVIDER ===
    drawOrnament(ctx, W / 2, y, emerald);
    y += 45;

    // === TRANSLATION ===
    if (transLines.length > 0) {
      ctx.direction = "ltr";
      ctx.font = "italic 24px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "#9ca3af";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      transLines.forEach((line, i) => {
        ctx.fillText(line, W / 2, y + i * transLineH);
      });
    }

    // === BOTTOM BRANDING (fixed at bottom) ===
    drawOrnament(ctx, W / 2, H - 130, emerald);
    ctx.direction = "ltr";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.fillText("quran.awab.design", W / 2, H - 70);

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("Failed to generate image")),
        "image/png"
      );
    });
  }, [dailyVerse, surahName, cleanTranslation]);

  const handleShare = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSharing(true);
      try {
        const blob = await generateShareImage();
        const file = new File([blob], "verse-of-the-day.png", {
          type: "image/png",
        });
        const shareText = `${dailyVerse!.text_uthmani}\n\n\u201C${cleanTranslation}\u201D\n\n\u2014 ${surahName} ${dailyVerse!.verse_key}`;

        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], text: shareText });
        } else {
          // Fallback: download image + open WhatsApp with text
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "verse-of-the-day.png";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          window.open(
            `https://wa.me/?text=${encodeURIComponent(shareText)}`,
            "_blank"
          );
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError")
          console.error("Share failed:", err);
      } finally {
        setSharing(false);
      }
    },
    [dailyVerse, surahName, cleanTranslation, generateShareImage]
  );

  if (!dailyVerse) return null;

  const verseHref = `/${dailyVerse.chapter_id}?verse=${dailyVerse.verse_key.split(":")[1]}`;
  const isThisPlaying = isPlaying && activeVerseKey === dailyVerse.verse_key;

  return (
    <div className="h-full flex flex-col justify-between gap-6 p-6 md:p-8 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
      <div>
        <Link href={verseHref} className="block">
          <p
            dir="rtl"
            className="font-Scheherazade_New text-[1.85rem] md:text-[2.35rem] text-white leading-[2.15]"
          >
            {dailyVerse.text_uthmani}
          </p>
        </Link>
        <p className="mt-4 text-[13px] text-white/55 font-english">
          {surahName}
          <span className="mx-2 text-white/20" aria-hidden="true">·</span>
          <span className="tabular-nums">{dailyVerse.verse_key}</span>
          <span className="mx-2 text-white/20" aria-hidden="true">·</span>
          {t("verseOfTheDay")}
        </p>
        {cleanTranslation && (
          <p className="mt-4 max-w-[68ch] text-[15px] leading-relaxed text-white/60 font-english line-clamp-3">
            {cleanTranslation}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={isThisPlaying ? "primary" : "secondary"}
          onClick={() => playSurah(dailyVerse.chapter_id, dailyVerse.verse_key)}
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{tAudio("listen")}</span>
        </Button>
        <Button size="sm" variant="secondary" onClick={handleShare} disabled={sharing}>
          {sharing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Share2 className="w-3.5 h-3.5" />
          )}
          <span>{sharing ? t("generating") : t("shareWhatsApp")}</span>
        </Button>
      </div>
    </div>
  );
}
