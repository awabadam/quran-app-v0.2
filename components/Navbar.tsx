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

export default function Navbar() {
  const { setIsSearchOpen, readingMode, setReadingMode } = useSettings();
  const pathname = usePathname();
  const readingNav = useReadingNav();
  const t = useTranslations("nav");
  const tSettings = useTranslations("settings");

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

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 bg-[hsl(240,6%,7%)]/92 backdrop-blur-2xl border-b border-white/[0.06]">
        <div className="w-full px-4 md:px-6">
          <div className="flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3 h-14">
            {/* Left: Brand + Surah breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <Link href="/" className="flex items-center gap-2.5 group flex-shrink-0">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/15 text-white/75">
                  <span className="font-bold font-english text-sm text-white/80">Q</span>
                </div>
                {!currentSurah && (
                  <span className="hidden md:block text-sm font-english text-white/70">
                    {t("appName")}
                  </span>
                )}
              </Link>
              {currentSurah && (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-gray-700">/</span>
                  <span dir="rtl" className="font-Scheherazade_New text-base text-white/55 truncate">
                    {currentSurah.arabic}
                  </span>
                  <span className="hidden sm:inline text-xs text-gray-500 font-english truncate">
                    {currentSurah.name}
                  </span>
                </div>
              )}
            </div>

            {/* Center: Perfectly centered primary nav */}
            <nav className="hidden md:flex items-center gap-0.5 p-1 rounded-xl bg-white/[0.025] border border-white/[0.05]">
              {navLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`px-3.5 py-1 rounded-lg font-english text-xs transition-all duration-200 ${
                      active
                        ? "bg-white/[0.08] text-white font-medium"
                        : "text-gray-400 hover:text-gray-200 hover:bg-white/[0.03]"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Reading controls + global utilities */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              {readingNav && (
                <div className="hidden md:flex items-center gap-1.5">
                  {/* 1-click Flow / Book switcher */}
                  <div
                    className="inline-flex items-center p-0.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                    role="group"
                    aria-label={tSettings("layout")}
                  >
                    <button
                      onClick={() => setReadingMode("flow")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-english transition-all ${
                        readingMode === "flow"
                          ? "bg-white/[0.08] text-white font-medium"
                          : "text-white/45 hover:text-white"
                      }`}
                      title={tSettings("flow")}
                    >
                      <AlignRight className="w-3 h-3" />
                      <span>{tSettings("flow")}</span>
                    </button>
                    <button
                      onClick={() => setReadingMode("line")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-english transition-all ${
                        readingMode === "line"
                          ? "bg-white/[0.08] text-white font-medium"
                          : "text-white/45 hover:text-white"
                      }`}
                      title={tSettings("line")}
                    >
                      <Rows3 className="w-3 h-3" />
                      <span>{tSettings("line")}</span>
                    </button>
                    <button
                      onClick={() => setReadingMode("spread")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-english transition-all ${
                        readingMode === "spread"
                          ? "bg-white/[0.08] text-white font-medium"
                          : "text-white/45 hover:text-white"
                      }`}
                      title={tSettings("spread")}
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>{tSettings("spread")}</span>
                    </button>
                  </div>

                  {isSurahPage && (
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

                  <Button
                    size="icon"
                    variant="secondary"
                    onClick={() => readingNav.setSettingsOpen(true)}
                    className="h-8 w-8 rounded-xl"
                    title={t("settings")}
                    aria-label={t("settings")}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </Button>
                </div>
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
                <kbd className="hidden lg:inline text-[10px] text-gray-500 font-english ms-0.5">
                  ⌘K
                </kbd>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[hsl(240,6%,7%)]/95 backdrop-blur-2xl border-t border-white/[0.06] px-4 py-1.5 safe-area-bottom">
        <div className="flex items-center justify-around">
          {isSurahPage && readingNav ? (
            <>
              <button
                onClick={() => readingNav.setSettingsOpen(true)}
                className="flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-gray-300 active:text-emerald-400 transition-colors"
              >
                <SlidersHorizontal className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("settings")}</span>
              </button>

              <Link
                href="/"
                className="flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-gray-300 active:text-emerald-400 transition-colors"
              >
                <Home className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("home")}</span>
              </Link>

              <button
                onClick={() => readingNav.setSideMenuOpen(true)}
                className="flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-gray-300 active:text-emerald-400 transition-colors"
              >
                <List className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{t("index")}</span>
              </button>
            </>
          ) : (
            navLinks.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl transition-colors ${
                  isActive(href) ? "text-emerald-400" : "text-gray-400"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-english">{label}</span>
              </Link>
            ))
          )}
        </div>
      </nav>
    </>
  );
}
