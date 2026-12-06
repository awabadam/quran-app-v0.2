"use client";

import { useRef, useCallback } from "react";
import { cn } from "@/lib/utils";

/**
 * Hue/chroma wheel in OKLCH. Angle = hue (0° at top, clockwise), distance from
 * centre = chroma. Lightness is never picked here: it comes from the active
 * theme (--accent-l), so any choice stays readable in dark, sepia and light.
 */
export default function ColorWheel({
  hue,
  chroma,
  maxChroma,
  onChange,
  label,
  size = 176,
  className,
}: {
  hue: number;
  chroma: number;
  maxChroma: number;
  onChange: (hue: number, chroma: number) => void;
  label: string;
  size?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const pick = useCallback(
    (clientX: number, clientY: number) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      const radius = rect.width / 2;
      const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
      const h = Math.round((angle + 360) % 360);
      const c = Math.min(Math.hypot(dx, dy) / radius, 1) * maxChroma;
      onChange(h, Math.round(c * 1000) / 1000);
    },
    [maxChroma, onChange]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 15 : 5;
    const cStep = maxChroma / 10;
    let h = hue;
    let c = chroma;
    if (e.key === "ArrowRight") h = (hue + step) % 360;
    else if (e.key === "ArrowLeft") h = (hue - step + 360) % 360;
    else if (e.key === "ArrowUp") c = Math.min(chroma + cStep, maxChroma);
    else if (e.key === "ArrowDown") c = Math.max(chroma - cStep, 0);
    else return;
    e.preventDefault();
    onChange(h, Math.round(c * 1000) / 1000);
  };

  // Hue stops every 30° at the theme's accent lightness and full chroma.
  const stops = Array.from({ length: 13 }, (_, i) => `oklch(var(--accent-l) ${maxChroma} ${i * 30})`).join(", ");
  const r = Math.min(chroma / maxChroma, 1) * 50;
  const rad = (hue * Math.PI) / 180;
  const knobX = 50 + r * Math.sin(rad);
  const knobY = 50 - r * Math.cos(rad);

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={hue}
      aria-valuetext={`Hue ${hue}°, intensity ${Math.round((chroma / maxChroma) * 100)}%`}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e.clientX, e.clientY);
      }}
      className={cn("relative shrink-0 rounded-full touch-none cursor-crosshair border border-line", className)}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle closest-side, oklch(var(--accent-l) 0 0), transparent), conic-gradient(${stops})`,
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-pop ring-1 ring-black/20"
        style={{ left: `${knobX}%`, top: `${knobY}%`, backgroundColor: "var(--accent)" }}
      />
    </div>
  );
}
