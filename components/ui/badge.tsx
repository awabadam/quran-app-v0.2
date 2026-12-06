import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "emerald" | "outline";
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-surface-2 text-ink-2 border-line",
  // "emerald" is the historical name for the accent variant; it follows the user's accent colour.
  emerald: "bg-accent-soft text-accent border-accent-line",
  outline: "bg-transparent text-ink-3 border-line",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-english font-medium tabular-nums",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
