"use client";
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export type ReadingMode = "flow" | "line" | "spread";
export type ReadingTheme = "dark" | "sepia" | "light";
export const ACCENTS = ["emerald", "lapis", "garnet", "saffron", "graphite"] as const;
export type AccentColor = (typeof ACCENTS)[number];

const THEME_COLORS: Record<ReadingTheme, string> = {
  dark: "#131316",
  sepia: "#f5efe2",
  light: "#fbfbfc",
};

function applyTheme(theme: ReadingTheme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
}

type SettingsContextType = {
  fontSize: number;
  setFontSize: (size: number) => void;
  fontFace: string;
  setFontFace: (font: string) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (isOpen: boolean) => void;
  readingMode: ReadingMode;
  setReadingMode: (mode: ReadingMode) => void;
  showTranslation: boolean;
  setShowTranslation: (show: boolean) => void;
  autoScroll: boolean;
  setAutoScroll: (enabled: boolean) => void;
  theme: ReadingTheme;
  setTheme: (theme: ReadingTheme) => void;
  accent: AccentColor;
  setAccent: (accent: AccentColor) => void;
  resetSettings: () => void;
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const DEFAULTS = {
  fontSize: 28,
  readingMode: "flow" as ReadingMode,
  showTranslation: true,
  autoScroll: true,
  theme: "dark" as ReadingTheme,
  accent: "emerald" as AccentColor,
};

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [fontSize, setFontSize] = useState(DEFAULTS.fontSize);
  const [fontFace, setFontFace] = useState("Scheherazade_New");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [readingMode, setReadingMode] = useState<ReadingMode>(DEFAULTS.readingMode);
  const [showTranslation, setShowTranslation] = useState(DEFAULTS.showTranslation);
  const [autoScroll, setAutoScroll] = useState(DEFAULTS.autoScroll);
  const [theme, setThemeState] = useState<ReadingTheme>(DEFAULTS.theme);
  const [accent, setAccentState] = useState<AccentColor>(DEFAULTS.accent);

  useEffect(() => {
    const savedSize = localStorage.getItem("quran-font-size");
    if (savedSize) setFontSize(Number(savedSize));

    const savedMode = localStorage.getItem("quran-reading-mode") as ReadingMode;
    if (savedMode === "flow" || savedMode === "line" || savedMode === "spread") setReadingMode(savedMode);

    const savedTranslation = localStorage.getItem("quran-show-translation");
    if (savedTranslation !== null) setShowTranslation(savedTranslation === "true");

    const savedAutoScroll = localStorage.getItem("quran-auto-scroll");
    if (savedAutoScroll !== null) setAutoScroll(savedAutoScroll === "true");

    const savedTheme = localStorage.getItem("quran-theme") as ReadingTheme;
    if (savedTheme === "dark" || savedTheme === "sepia" || savedTheme === "light") {
      setThemeState(savedTheme);
      applyTheme(savedTheme);
    } else {
      applyTheme("dark");
    }

    const savedAccent = localStorage.getItem("quran-accent") as AccentColor;
    if (ACCENTS.includes(savedAccent)) {
      setAccentState(savedAccent);
      document.documentElement.dataset.accent = savedAccent;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSetFontSize = useCallback((size: number) => {
    setFontSize(size);
    localStorage.setItem("quran-font-size", size.toString());
  }, []);

  const handleSetReadingMode = useCallback((mode: ReadingMode) => {
    setReadingMode(mode);
    localStorage.setItem("quran-reading-mode", mode);
  }, []);

  const handleSetShowTranslation = useCallback((show: boolean) => {
    setShowTranslation(show);
    localStorage.setItem("quran-show-translation", String(show));
  }, []);

  const handleSetAutoScroll = useCallback((enabled: boolean) => {
    setAutoScroll(enabled);
    localStorage.setItem("quran-auto-scroll", String(enabled));
  }, []);

  const handleSetTheme = useCallback((nextTheme: ReadingTheme) => {
    setThemeState(nextTheme);
    localStorage.setItem("quran-theme", nextTheme);
    applyTheme(nextTheme);
  }, []);

  const handleSetAccent = useCallback((nextAccent: AccentColor) => {
    setAccentState(nextAccent);
    localStorage.setItem("quran-accent", nextAccent);
    document.documentElement.dataset.accent = nextAccent;
  }, []);

  const resetSettings = useCallback(() => {
    handleSetFontSize(DEFAULTS.fontSize);
    handleSetReadingMode(DEFAULTS.readingMode);
    handleSetShowTranslation(DEFAULTS.showTranslation);
    handleSetAutoScroll(DEFAULTS.autoScroll);
    handleSetTheme(DEFAULTS.theme);
    handleSetAccent(DEFAULTS.accent);
  }, [handleSetFontSize, handleSetReadingMode, handleSetShowTranslation, handleSetAutoScroll, handleSetTheme, handleSetAccent]);

  return (
    <SettingsContext.Provider
      value={{
        fontSize,
        setFontSize: handleSetFontSize,
        fontFace,
        setFontFace,
        isSearchOpen,
        setIsSearchOpen,
        readingMode,
        setReadingMode: handleSetReadingMode,
        showTranslation,
        setShowTranslation: handleSetShowTranslation,
        autoScroll,
        setAutoScroll: handleSetAutoScroll,
        theme,
        setTheme: handleSetTheme,
        accent,
        setAccent: handleSetAccent,
        resetSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
