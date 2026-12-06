import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "emerald" | "gold" | "outline";
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-white/[0.05] text-gray-300 border-white/[0.08]",
  emerald: "bg-emerald-500/12 text-emerald-400 border-emerald-500/25",
  gold: "bg-gold-500/10 text-gold-400 border-gold-500/25",
  outline: "bg-transparent text-gray-400 border-white/[0.08]",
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
