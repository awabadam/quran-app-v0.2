"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useSettings } from "@/context/SettingsContext";

export function Toaster({ ...props }: ToasterProps) {
  const { theme } = useSettings();

  return (
    <Sonner
      theme={theme === "dark" ? "dark" : "light"}
      position="top-center"
      toastOptions={{
        classNames: {
          toast:
            "!bg-surface !border !border-line !text-ink !rounded-xl !shadow-pop !font-english !text-xs",
          description: "!text-ink-3",
          // Undo and other toast actions: a quiet tinted button on the theme's tokens.
          actionButton: "!bg-ink/[0.08] !text-ink !font-medium !rounded-lg hover:!bg-ink/[0.12]",
          success: "!border-accent-line [&_[data-icon]]:!text-accent",
          error: "!border-line",
        },
      }}
      {...props}
    />
  );
}
