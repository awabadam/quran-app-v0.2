"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useSettings } from "@/context/SettingsContext";

// Off the critical path: neither is needed to read.
const CommandPalette = dynamic(() => import("@/components/CommandPalette"), { ssr: false });
const Toaster = dynamic(() => import("@/components/ui/sonner").then((m) => m.Toaster), { ssr: false });

/** The search palette (loaded the first time search opens) and toasts (after load). */
export default function LazyChrome() {
  const { isSearchOpen } = useSettings();
  const [paletteWanted, setPaletteWanted] = useState(false);
  useEffect(() => {
    if (isSearchOpen) setPaletteWanted(true);
  }, [isSearchOpen]);
  return (
    <>
      {paletteWanted && <CommandPalette />}
      <Toaster />
    </>
  );
}
