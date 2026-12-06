import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "w-full h-11 px-4 rounded-xl bg-white/[0.03] border border-white/[0.06] text-gray-100 placeholder:text-gray-600 font-english text-sm transition-all duration-200 focus:outline-none focus:border-emerald-500/35 focus:bg-white/[0.05] disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export { Input };
