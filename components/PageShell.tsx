import * as React from "react";
import { cn } from "@/lib/utils";

interface PageShellProps {
  children: React.ReactNode;
  size?: "wide" | "narrow";
  className?: string;
}

export function PageShell({ children, size = "wide", className }: PageShellProps) {
  return (
    <main
      className={cn(
        "min-h-screen w-full pt-20 md:pt-24 pb-16 md:pb-8 px-4 md:px-6",
        className
      )}
    >
      <div className={size === "narrow" ? "max-w-3xl" : undefined}>{children}</div>
    </main>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  action,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn("flex items-end justify-between gap-4 mb-8", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl md:text-[1.75rem] font-english text-ink leading-tight truncate text-balance">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] text-ink-3 font-english mt-2 text-pretty">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
