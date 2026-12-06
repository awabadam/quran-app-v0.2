import { cn } from "@/lib/utils";

interface ProgressRingProps {
  /** 0 to 1 */
  value: number;
  /** Stroke width in viewBox units (the box is 100 wide) */
  stroke?: number;
  className?: string;
}

/**
 * A circular progress track. Size it with className; the fill draws in the
 * accent, the track in a faint ink tint. Starts at 12 o'clock and runs
 * clockwise in both reading directions, like a clock.
 */
export default function ProgressRing({ value, stroke = 4, className }: ProgressRingProps) {
  const r = 50 - stroke / 2;
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg viewBox="0 0 100 100" className={cn("-rotate-90", className)} aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth={stroke} className="stroke-ink/10" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1 - v}
        className={cn(
          "stroke-accent transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none",
          v === 0 && "opacity-0"
        )}
      />
    </svg>
  );
}
