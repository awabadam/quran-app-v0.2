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
  SlidersHorizontal,
  List,
  BookOpen,
  AlignRight,
  Rows3,
} from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import { surahs } from "@/lib/surahs";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import InstallPWA from "@/components/InstallPWA";
import { Button } from "@/components/ui/button";

// Context so SideMenu and SettingsDrawer can be opened from the navbar
export const ReadingNavContext = createContext<{
  sideMenuOpen: boolean;
  setSideMenuOpen: (v: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
} | null>(null);

export function useReadingNav() {
  return useContext(ReadingNavContext);
}

export function ReadingNavProvider({ children }: { children: React.ReactNode }) {
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <ReadingNavContext.Provider
      value={{ sideMenuOpen, setSideMenuOpen, settingsOpen, setSettingsOpen }}
    >
      {children}
    </ReadingNavContext.Provider>
  );
}

const READING_MODES = [
  { mode: "flow", Icon: AlignRight },
  { mode: "line", Icon: Rows3 },
  { mode: "spread", Icon: BookOpen },
] as const;

export default function Navbar() {
  const { setIsSearchOpen, readingMode, setReadingMode } = useSettings();
  const pathname = usePathname();
  const readingNav = useReadingNav();
  const t = useTranslations("nav");
  const tSettings = useTranslations("settings");

  // next-intl's usePathname strips the locale prefix: "/1", "/bypage/3"
  const isSurahPage = /^\/\d+$/.test(pathname);
  // Reading-mode toggle only applies to the surah reader; the mushaf page view has a fixed layout.
  const isReadingPage = isSurahPage;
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

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const openSettings = () => readingNav?.setSettingsOpen(true);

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

            {/* End: reading controls + global utilities */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              {isReadingPage && (
                <div className="hidden md:flex items-center gap-1.5">
                  <div
                    className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-line"
                    role="group"
                    aria-label={tSettings("layout")}
                  >
                    {READING_MODES.map(({ mode, Icon }) => {
                      const active = readingMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setReadingMode(mode)}
                          aria-pressed={active}
                          title={tSettings(mode)}
                          className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-md text-[11px] font-english transition-colors duration-150 ${
                            active
                              ? "bg-surface-2 text-ink font-medium"
                              : "text-ink-3 hover:text-ink"
                          }`}
                        >
                          <Icon className="w-3 h-3" aria-hidden="true" />
                          <span>{tSettings(mode)}</span>
                        </button>
                      );
                    })}
                  </div>

                  {isSurahPage && readingNav && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => readingNav.setSideMenuOpen(true)}
                      className="xl:hidden"
                      title={t("index")}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">{t("index")}</span>
                    </Button>
                  )}
                </div>
              )}

              {/* Settings holds appearance too, so it is reachable on every page.
                  On mobile surah pages the bottom bar already carries it. */}
              {readingNav && (
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={openSettings}
                  className={`h-8 w-8 rounded-lg ${isSurahPage ? "hidden md:inline-flex" : ""}`}
                  title={t("settings")}
                  aria-label={t("settings")}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </Button>
              )}
              <InstallPWA />
              <LanguageSwitcher />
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

      {/* Mobile bottom tab bar (fixed 4rem tall + safe area; AudioPlayer sits above it) */}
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
                className={`${tabClass} text-ink-3 active:text-ink`}
              >
                <List className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("index")}</span>
              </button>

              <button
                type="button"
                onClick={openSettings}
                className={`${tabClass} text-ink-3 active:text-ink`}
              >
                <SlidersHorizontal className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("settings")}</span>
              </button>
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
        </div>
      </nav>
    </>
  );
}
