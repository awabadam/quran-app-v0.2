"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      toastOptions={{
        classNames: {
          toast:
            "!bg-[hsl(240,5%,10%)]/95 !backdrop-blur-md !border !border-white/[0.08] !text-gray-200 !rounded-xl !shadow-2xl !font-english !text-xs",
          success: "!border-emerald-500/25",
          error: "!border-red-500/30",
        },
      }}
      {...props}
    />
  );
}
