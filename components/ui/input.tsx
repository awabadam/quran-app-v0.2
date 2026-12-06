import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "w-full h-11 px-4 rounded-lg bg-surface border border-line text-ink placeholder:text-ink-3 font-english text-sm transition-[border-color,background-color] duration-150 hover:border-line-strong focus:outline-none focus-visible:outline-none focus:border-accent-line focus:ring-2 focus:ring-accent/20 disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export { Input };
