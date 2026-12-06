"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { useState, createContext, useContext, useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  Home,
  Bookmark,
  Heart,
  Info,
  Search,
  List,
  Languages,
  Settings2,
} from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import { surahs } from "@/lib/surahs";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import InstallPWA from "@/components/InstallPWA";
import { Button } from "@/components/ui/button";
import SettingsButton, { SettingsSheet } from "@/components/settings/SettingsButton";
import { ReadingPanelButton } from "@/components/settings/ReadingPanel";

// Reader chrome that the navbar / mobile tab bar can open: the surah index
// sheet (SideMenu) and, on small screens, the reader panel sheet
// (Translation + Settings) rendered by SurahView's ReaderShell.
export const ReadingNavContext = createContext<{
  sideMenuOpen: boolean;
  setSideMenuOpen: (v: boolean) => void;
  readerPanelOpen: boolean;
  setReaderPanelOpen: (v: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
  /** Spots in the header the reader toolbar moves into on wide screens. */
  toolbarStart: HTMLElement | null;
  setToolbarStart: (el: HTMLElement | null) => void;
  toolbarEnd: HTMLElement | null;
  setToolbarEnd: (el: HTMLElement | null) => void;
} | null>(null);

export function useReadingNav() {
  return useContext(ReadingNavContext);
}

export function ReadingNavProvider({ children }: { children: React.ReactNode }) {
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [readerPanelOpen, setReaderPanelOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toolbarStart, setToolbarStart] = useState<HTMLElement | null>(null);
  const [toolbarEnd, setToolbarEnd] = useState<HTMLElement | null>(null);
  return (
    <ReadingNavContext.Provider
      value={{
        sideMenuOpen, setSideMenuOpen, readerPanelOpen, setReaderPanelOpen, settingsOpen, setSettingsOpen,
        toolbarStart, setToolbarStart, toolbarEnd, setToolbarEnd,
      }}
    >
      {children}
    </ReadingNavContext.Provider>
  );
}

export default function Navbar() {
  const { setIsSearchOpen, focusMode, readingMode } = useSettings();
  const pathname = usePathname();
  const readingNav = useReadingNav();
  const t = useTranslations("nav");

  // next-intl's usePathname strips the locale prefix: "/1", not "/en/1"
  const isSurahPage = /^\/\d+$/.test(pathname);
  const currentSurah = useMemo(() => {
    if (!isSurahPage) return null;
    const id = parseInt(pathname.slice(1), 10);
    return surahs.find((s) => s.id === id) || null;
  }, [isSurahPage, pathname]);

  const navLinks = [
    { href: "/", label: t("home"), Icon: Home },
    { href: "/bookmarks", label: t("bookmarks"), Icon: Bookmark },
    { href: "/athkar", label: t("athkar"), Icon: Heart },
    { href: "/about", label: t("about"), Icon: Info },
  ];

  // Reader focus mode: the reader owns the whole screen (no settings chrome;
  // the closed app-settings sheet renders nothing).
  if (isSurahPage && focusMode) return <SettingsSheet />;

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const tabClass =
    "flex flex-1 flex-col items-center justify-center gap-1 h-full min-w-0 transition-colors duration-150";

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 bg-bg/85 backdrop-blur-xl border-b border-line">
        <div className="w-full px-4 md:px-6">
          <div className="flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3 h-14">
            {/* Start: brand + surah breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <Link href="/" className="flex items-center gap-2.5 flex-shrink-0 rounded-lg">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center border border-line-strong text-ink-2 font-bold font-english text-sm">
                  Q
                </span>
                {!currentSurah && (
                  <span className="hidden md:block text-sm font-english text-ink-2">
                    {t("appName")}
                  </span>
                )}
              </Link>
              {currentSurah && (
                <div className="flex items-center gap-2 min-w-0">
                  <span aria-hidden="true" className="text-ink-4">/</span>
                  <span lang="ar" dir="rtl" className="font-Scheherazade_New text-base text-ink-2 truncate">
                    {currentSurah.arabic}
                  </span>
                  <bdi className="hidden sm:inline text-xs text-ink-3 font-english truncate">
                    {currentSurah.name}
                  </bdi>
                </div>
              )}
              {/* Reader controls (index, layout) on wide screens: filled by SurahView. */}
              {isSurahPage && (
                <div ref={readingNav?.setToolbarStart} className="hidden xl:flex items-center gap-1 ps-4" />
              )}
            </div>

            {/* Centre: primary nav */}
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`px-3 py-1.5 rounded-lg font-english text-[13px] transition-colors duration-150 ${
                      active
                        ? "bg-ink/5 text-ink font-medium"
                        : "text-ink-3 hover:text-ink"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            {/* End: global utilities (reader controls live in the reader shell) */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              {/* Reader toggles (tajweed, display, translation, focus) on wide screens. */}
              {isSurahPage && (
                <div ref={readingNav?.setToolbarEnd} className="hidden xl:flex items-center gap-0.5 pe-3" />
              )}
              <InstallPWA />
              <LanguageSwitcher />
              {/* App settings (theme, accent, language, backup); reading options are in the reader's "Aa" panel. */}
              <SettingsButton side="bottom" className="hidden md:inline-flex" />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setIsSearchOpen(true)}
                aria-label={t("search")}
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t("search")}</span>
                <kbd className="hidden lg:inline text-[10px] text-ink-3 font-english ms-0.5">
                  ⌘K
                </kbd>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar (fixed 4rem tall + safe area). On surah pages it
          drives the reader shell: Index opens the surah index sheet, Translation
          opens the translation sheet, Aa opens the reading panel. Elsewhere the
          last tab opens app settings. */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-bg/90 backdrop-blur-xl border-t border-line safe-area-bottom">
        <div className="flex items-stretch h-16 px-2">
          {isSurahPage && readingNav ? (
            <>
              <Link href="/" className={`${tabClass} text-ink-3 active:text-ink`}>
                <Home className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("home")}</span>
              </Link>

              <button
                type="button"
                onClick={() => readingNav.setSideMenuOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={readingNav.sideMenuOpen}
                className={`${tabClass} text-ink-3 active:text-ink`}
              >
                <List className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("index")}</span>
              </button>

              <button
                type="button"
                onClick={() => readingNav.setReaderPanelOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={readingNav.readerPanelOpen}
                className={`${tabClass} text-ink-3 active:text-ink`}
              >
                <Languages className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("translation")}</span>
              </button>

              <ReadingPanelButton variant="tab" mode={readingMode} />
            </>
          ) : (
            navLinks.map(({ href, label, Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`${tabClass} ${active ? "text-accent" : "text-ink-3 active:text-ink"}`}
                >
                  <Icon className="w-5 h-5" strokeWidth={1.75} />
                  <span className="text-[11px] font-english truncate max-w-full px-1">{label}</span>
                </Link>
              );
            })
          )}
          {!(isSurahPage && readingNav) && readingNav && (
            <button
              type="button"
              onClick={() => readingNav.setSettingsOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={readingNav.settingsOpen}
              className={`${tabClass} text-ink-3 active:text-ink`}
            >
              <Settings2 className="w-5 h-5" strokeWidth={1.75} />
              <span className="text-[11px] font-english">{t("settings")}</span>
            </button>
          )}
        </div>
      </nav>
      <SettingsSheet />
    </>
  );
}
