"use client";
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";

export type ReadingMode = "flow" | "line" | "spread";
export type ReadingTheme = "dark" | "sepia" | "light";
/** "default" = the app's emerald; otherwise a hue (0–360) + chroma (0–0.16) from the colour wheel. */
export type AccentColor = "default" | { h: number; c: number };

export const DEFAULT_ACCENT = { h: 162, c: 0.15 };
export const MAX_ACCENT_CHROMA = 0.16;

function applyAccent(accent: AccentColor) {
  const root = document.documentElement;
  if (accent === "default") {
    root.dataset.accent = "default";
    root.style.removeProperty("--accent-h");
    root.style.removeProperty("--accent-c");
  } else {
    root.dataset.accent = "custom";
    root.style.setProperty("--accent-h", String(accent.h));
    root.style.setProperty("--accent-c", String(accent.c));
  }
}

function parseAccent(raw: string | null): AccentColor {
  if (!raw || raw === "default") return "default";
  try {
    const v = JSON.parse(raw);
    if (typeof v?.h === "number" && typeof v?.c === "number") {
      return {
        h: ((v.h % 360) + 360) % 360,
        c: Math.min(Math.max(v.c, 0), MAX_ACCENT_CHROMA),
      };
    }
  } catch {}
  return "default";
}

const THEME_COLORS: Record<ReadingTheme, string> = {
  dark: "#131316",
  sepia: "#f5efe2",
  light: "#fbfbfc",
};

function applyTheme(theme: ReadingTheme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", THEME_COLORS[theme]);
}

/**
 * Swap the theme with every CSS transition suppressed: otherwise each element
 * with a colour transition animates on its own, which blocks the main thread
 * for over a second on slow devices. The style is removed after two frames, once
 * the new colours have been painted.
 */
function applyThemeWithoutTransitions(theme: ReadingTheme) {
  const style = document.createElement("style");
  style.textContent =
    "*,*::before,*::after{transition:none!important}";
  document.head.appendChild(style);
  applyTheme(theme);
  // Force a style recalc so the new colours land before transitions return.
  void document.body.offsetHeight;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => style.remove());
  });
}

type SettingsContextType = {
  /** True once the saved preferences have been read (the reader waits for its mode). */
  ready: boolean;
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
  /** Colour-coded tajweed (KFGQPC V4 fonts) in the mushaf views, with a legend in the margin. */
  showTajweed: boolean;
  setShowTajweed: (enabled: boolean) => void;
  /** Desktop reader side panels, each shown or hidden on its own. */
  showIndexPanel: boolean;
  setShowIndexPanel: (show: boolean) => void;
  showTranslationPanel: boolean;
  setShowTranslationPanel: (show: boolean) => void;
  /** Reader focus mode: hides the index and translation panels. */
  focusMode: boolean;
  setFocusMode: (enabled: boolean) => void;
  theme: ReadingTheme;
  setTheme: (theme: ReadingTheme) => void;
  accent: AccentColor;
  setAccent: (accent: AccentColor) => void;
  /** api.quran.com translation resource id; null = the locale's default. */
  translationId: number | null;
  setTranslationId: (id: number | null) => void;
  /** api.quran.com tafsir resource id; null = the locale's default. */
  tafsirId: number | null;
  setTafsirId: (id: number | null) => void;
  resetSettings: () => void;
};

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

const DEFAULTS = {
  fontSize: 28,
  readingMode: "flow" as ReadingMode,
  showTranslation: true,
  autoScroll: true,
  showTajweed: false,
  focusMode: false,
  showIndexPanel: true,
  showTranslationPanel: true,
  theme: "dark" as ReadingTheme,
  accent: "default" as AccentColor,
  translationId: null as number | null,
  tafsirId: null as number | null,
};

function parseResourceId(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function storeResourceId(key: string, id: number | null) {
  if (id === null) localStorage.removeItem(key);
  else localStorage.setItem(key, String(id));
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [fontSize, setFontSize] = useState(DEFAULTS.fontSize);
  const [fontFace, setFontFace] = useState("Scheherazade_New");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [readingMode, setReadingMode] = useState<ReadingMode>(
    DEFAULTS.readingMode,
  );
  const [showTranslation, setShowTranslation] = useState(
    DEFAULTS.showTranslation,
  );
  const [autoScroll, setAutoScroll] = useState(DEFAULTS.autoScroll);
  const [showTajweed, setShowTajweed] = useState(DEFAULTS.showTajweed);
  const [focusMode, setFocusMode] = useState(DEFAULTS.focusMode);
  const [showIndexPanel, setShowIndexPanel] = useState(DEFAULTS.showIndexPanel);
  const [showTranslationPanel, setShowTranslationPanel] = useState(
    DEFAULTS.showTranslationPanel,
  );
  const [theme, setThemeState] = useState<ReadingTheme>(DEFAULTS.theme);
  const [accent, setAccentState] = useState<AccentColor>(DEFAULTS.accent);
  const [translationId, setTranslationIdState] = useState<number | null>(
    DEFAULTS.translationId,
  );
  const [tafsirId, setTafsirIdState] = useState<number | null>(
    DEFAULTS.tafsirId,
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Blocked storage (private modes, embedded views) must not keep the reader blank.
    try {
      const savedSize = localStorage.getItem("quran-font-size");
      if (savedSize) setFontSize(Number(savedSize));

      const savedMode = localStorage.getItem(
        "quran-reading-mode",
      ) as ReadingMode;
      if (
        savedMode === "flow" ||
        savedMode === "line" ||
        savedMode === "spread"
      )
        setReadingMode(savedMode);

      const savedTranslation = localStorage.getItem("quran-show-translation");
      if (savedTranslation !== null)
        setShowTranslation(savedTranslation === "true");

      const savedAutoScroll = localStorage.getItem("quran-auto-scroll");
      if (savedAutoScroll !== null) setAutoScroll(savedAutoScroll === "true");
      const savedTajweed = localStorage.getItem("quran-tajweed");
      if (savedTajweed !== null) setShowTajweed(savedTajweed === "true");
      const savedFocus = localStorage.getItem("quran-focus");
      if (savedFocus !== null) setFocusMode(savedFocus === "true");
      const savedIndexPanel = localStorage.getItem("quran-index-panel");
      if (savedIndexPanel !== null)
        setShowIndexPanel(savedIndexPanel === "true");
      const savedTranslationPanel = localStorage.getItem(
        "quran-translation-panel",
      );
      if (savedTranslationPanel !== null)
        setShowTranslationPanel(savedTranslationPanel === "true");

      const savedTheme = localStorage.getItem("quran-theme") as ReadingTheme;
      if (
        savedTheme === "dark" ||
        savedTheme === "sepia" ||
        savedTheme === "light"
      ) {
        setThemeState(savedTheme);
        applyTheme(savedTheme);
      } else {
        applyTheme("dark");
      }

      const savedAccent = parseAccent(localStorage.getItem("quran-accent"));
      setAccentState(savedAccent);
      applyAccent(savedAccent);

      setTranslationIdState(
        parseResourceId(localStorage.getItem("quran-translation-id")),
      );
      setTafsirIdState(
        parseResourceId(localStorage.getItem("quran-tafsir-id")),
      );
    } catch {}
    setReady(true);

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

  const handleSetShowTajweed = useCallback((enabled: boolean) => {
    setShowTajweed(enabled);
    localStorage.setItem("quran-tajweed", String(enabled));
  }, []);

  const handleSetFocusMode = useCallback((enabled: boolean) => {
    setFocusMode(enabled);
    localStorage.setItem("quran-focus", String(enabled));
  }, []);

  const handleSetShowIndexPanel = useCallback((show: boolean) => {
    setShowIndexPanel(show);
    localStorage.setItem("quran-index-panel", String(show));
  }, []);

  const handleSetShowTranslationPanel = useCallback((show: boolean) => {
    setShowTranslationPanel(show);
    localStorage.setItem("quran-translation-panel", String(show));
  }, []);

  const handleSetTheme = useCallback((nextTheme: ReadingTheme) => {
    setThemeState(nextTheme);
    localStorage.setItem("quran-theme", nextTheme);
    applyThemeWithoutTransitions(nextTheme);
  }, []);

  const handleSetAccent = useCallback((nextAccent: AccentColor) => {
    setAccentState(nextAccent);
    localStorage.setItem(
      "quran-accent",
      nextAccent === "default" ? "default" : JSON.stringify(nextAccent),
    );
    applyAccent(nextAccent);
  }, []);

  const handleSetTranslationId = useCallback((id: number | null) => {
    setTranslationIdState(id);
    storeResourceId("quran-translation-id", id);
  }, []);

  const handleSetTafsirId = useCallback((id: number | null) => {
    setTafsirIdState(id);
    storeResourceId("quran-tafsir-id", id);
  }, []);

  const resetSettings = useCallback(() => {
    handleSetFontSize(DEFAULTS.fontSize);
    handleSetReadingMode(DEFAULTS.readingMode);
    handleSetShowTranslation(DEFAULTS.showTranslation);
    handleSetAutoScroll(DEFAULTS.autoScroll);
    handleSetShowTajweed(DEFAULTS.showTajweed);
    handleSetFocusMode(DEFAULTS.focusMode);
    handleSetShowIndexPanel(DEFAULTS.showIndexPanel);
    handleSetShowTranslationPanel(DEFAULTS.showTranslationPanel);
    handleSetTheme(DEFAULTS.theme);
    handleSetAccent(DEFAULTS.accent);
    handleSetTranslationId(DEFAULTS.translationId);
    handleSetTafsirId(DEFAULTS.tafsirId);
  }, [
    handleSetFontSize,
    handleSetReadingMode,
    handleSetShowTranslation,
    handleSetAutoScroll,
    handleSetShowTajweed,
    handleSetFocusMode,
    handleSetShowIndexPanel,
    handleSetShowTranslationPanel,
    handleSetTheme,
    handleSetAccent,
    handleSetTranslationId,
    handleSetTafsirId,
  ]);

  const value = useMemo<SettingsContextType>(
    () => ({
      ready,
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
      showTajweed,
      setShowTajweed: handleSetShowTajweed,
      focusMode,
      setFocusMode: handleSetFocusMode,
      showIndexPanel,
      setShowIndexPanel: handleSetShowIndexPanel,
      showTranslationPanel,
      setShowTranslationPanel: handleSetShowTranslationPanel,
      theme,
      setTheme: handleSetTheme,
      accent,
      setAccent: handleSetAccent,
      translationId,
      setTranslationId: handleSetTranslationId,
      tafsirId,
      setTafsirId: handleSetTafsirId,
      resetSettings,
    }),
    [
      ready,
      fontSize,
      handleSetFontSize,
      fontFace,
      setFontFace,
      isSearchOpen,
      setIsSearchOpen,
      readingMode,
      handleSetReadingMode,
      showTranslation,
      handleSetShowTranslation,
      autoScroll,
      handleSetAutoScroll,
      showTajweed,
      handleSetShowTajweed,
      focusMode,
      handleSetFocusMode,
      showIndexPanel,
      handleSetShowIndexPanel,
      showTranslationPanel,
      handleSetShowTranslationPanel,
      theme,
      handleSetTheme,
      accent,
      handleSetAccent,
      translationId,
      handleSetTranslationId,
      tafsirId,
      handleSetTafsirId,
      resetSettings,
    ],
  );

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
