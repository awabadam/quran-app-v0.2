"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Loader2, Search, CornerDownLeft } from "lucide-react";
import { surahs } from "@/lib/surahs";
import { getLocaleTranslation } from "@/lib/translations";
import { useRouter } from "@/i18n/navigation";
import { useTranslations, useLocale } from "next-intl";
import { useSettings } from "@/context/SettingsContext";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface VerseResult {
  verse_key: string;
  text: string;
  translations: { text: string; name: string }[];
}

const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

function parseDirectVerseJump(query: string) {
  const match = query.trim().match(/^(\d{1,3})\s*[:\s]\s*(\d{1,3})$/);
  if (!match) return null;
  const surahId = Number(match[1]);
  const verseNum = Number(match[2]);
  if (surahId < 1 || surahId > 114 || verseNum < 1) return null;
  const surah = surahs.find((s) => s.id === surahId);
  if (!surah) return null;
  return { surah, verseNum, path: `/${surahId}?verse=${verseNum}` };
}

export default function CommandPalette() {
  const { isSearchOpen, setIsSearchOpen } = useSettings();
  const [query, setQuery] = useState("");
  const [verseResults, setVerseResults] = useState<VerseResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const router = useRouter();
  const debounceRef = useRef<NodeJS.Timeout>(undefined);
  const t = useTranslations("search");
  const locale = useLocale();
  const searchLang = getLocaleTranslation(locale).language;

  const directJump = useMemo(() => parseDirectVerseJump(query), [query]);

  const filteredSurahs = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed === "") return [];
    return surahs
      .filter(
        (surah) =>
          surah.name.toLowerCase().includes(trimmed.toLowerCase()) ||
          surah.arabic.includes(trimmed) ||
          surah.id.toString() === trimmed
      )
      .slice(0, 5);
  }, [query]);

  const navItems = useMemo(() => {
    const items: { key: string; path: string }[] = [];
    if (directJump) {
      items.push({ key: `jump-${directJump.path}`, path: directJump.path });
    }
    for (const surah of filteredSurahs) {
      items.push({ key: `surah-${surah.id}`, path: `/${surah.id}` });
    }
    for (const result of verseResults) {
      const [surahId, verseNum] = result.verse_key.split(":");
      items.push({
        key: `verse-${result.verse_key}`,
        path: `/${surahId}?verse=${verseNum}`,
      });
    }
    return items;
  }, [directJump, filteredSurahs, verseResults]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, verseResults.length]);

  const searchVerses = useCallback(
    async (q: string) => {
      if (!q || q.length < 3) {
        setVerseResults([]);
        return;
      }

      setSearching(true);
      try {
        const langParam = hasArabic(q) ? "" : `&language=${searchLang}`;
        const res = await fetch(
          `https://api.quran.com/api/v4/search?q=${encodeURIComponent(q)}${langParam}&size=5&page=1`
        );
        if (!res.ok) {
          setVerseResults([]);
          return;
        }
        const text = await res.text();
        if (!text) {
          setVerseResults([]);
          return;
        }
        const data = JSON.parse(text);
        setVerseResults(data?.search?.results || []);
      } catch {
        setVerseResults([]);
      } finally {
        setSearching(false);
      }
    },
    [searchLang]
  );

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (query.trim().length >= 3 && !directJump) {
      debounceRef.current = setTimeout(() => searchVerses(query.trim()), 400);
    } else {
      setVerseResults([]);
    }
    return () => clearTimeout(debounceRef.current);
  }, [query, directJump, searchVerses]);

  useEffect(() => {
    if (!isSearchOpen) {
      setQuery("");
      setVerseResults([]);
      setActiveIndex(0);
    }
  }, [isSearchOpen]);

  const navigate = (path: string) => {
    setIsSearchOpen(false);
    router.push(path);
  };

  const hasResults =
    !!directJump || filteredSurahs.length > 0 || verseResults.length > 0;

  const jumpIdx = directJump ? 0 : -1;
  const surahStartIdx = directJump ? 1 : 0;
  const verseStartIdx = surahStartIdx + filteredSurahs.length;

  return (
    <Dialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
      <DialogContent
        hideClose
        className="top-[18%] translate-y-0 p-0 overflow-hidden"
      >
        <DialogTitle className="sr-only">{t("searchQuran")}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("searchByName")}
        </DialogDescription>

        {/* Search input */}
        <div className="relative border-b border-line focus-within:border-accent-line transition-colors duration-150">
          <div className="pointer-events-none absolute inset-y-0 start-4 flex items-center">
            {searching ? (
              <Loader2 className="h-4 w-4 text-accent animate-spin" />
            ) : (
              <Search className="h-4 w-4 text-ink-3" />
            )}
          </div>
          <input
            className="h-12 w-full border-0 bg-transparent ps-11 pe-4 text-ink
              placeholder:text-ink-3 focus:ring-0 text-sm font-english outline-none"
            placeholder={t("placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                if (navItems.length > 0) {
                  setActiveIndex((prev) => (prev + 1) % navItems.length);
                }
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (navItems.length > 0) {
                  setActiveIndex(
                    (prev) => (prev - 1 + navItems.length) % navItems.length
                  );
                }
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (navItems[activeIndex]) {
                  navigate(navItems[activeIndex].path);
                } else if (query.trim().length >= 3) {
                  navigate(`/search?q=${encodeURIComponent(query.trim())}`);
                }
              }
            }}
            autoComplete="off"
            autoFocus
          />
        </div>

        <div className="max-h-96 overflow-y-auto scrollbar-thin">
          {/* Direct Surah:Verse jump */}
          {directJump && (
            <div className="p-1.5">
              <p className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-ink-3 font-english">
                {t("verses")}
              </p>
              <button
                onClick={() => navigate(directJump.path)}
                onMouseEnter={() => setActiveIndex(jumpIdx)}
                className={`w-full flex items-center justify-between cursor-pointer select-none rounded-lg p-2.5 transition-colors duration-150 ${
                  activeIndex === jumpIdx
                    ? "bg-accent-soft"
                    : "hover:bg-ink/5"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Badge variant="emerald">
                    {directJump.surah.id}:{directJump.verseNum}
                  </Badge>
                  <div className="flex flex-col text-start">
                    <bdi className="text-sm text-ink font-english">
                      {directJump.surah.name}
                    </bdi>
                    <span lang="ar" className="text-start text-sm text-ink-3 font-Scheherazade_New">
                      {directJump.surah.arabic}
                    </span>
                  </div>
                </div>
                <CornerDownLeft className="w-3.5 h-3.5 text-ink-3 me-1 rtl:-scale-x-100" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Surah matches */}
          {filteredSurahs.length > 0 && (
            <div className="p-1.5">
              <p className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-ink-3 font-english">
                {t("surahs")}
              </p>
              {filteredSurahs.map((surah, idx) => {
                const itemIdx = surahStartIdx + idx;
                const isSelected = activeIndex === itemIdx;
                return (
                  <button
                    key={surah.id}
                    onClick={() => navigate(`/${surah.id}`)}
                    onMouseEnter={() => setActiveIndex(itemIdx)}
                    className={`w-full flex items-center justify-between cursor-pointer select-none rounded-lg p-2.5 transition-colors duration-150 ${
                      isSelected ? "bg-ink/[0.07]" : "hover:bg-ink/5"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-surface-2 text-ink-3 text-xs font-english font-medium tabular-nums">
                        {surah.id}
                      </div>
                      <div className="flex flex-col text-start">
                        <bdi className="text-sm text-ink font-english">
                          {surah.name}
                        </bdi>
                        <span lang="ar" className="text-start text-sm text-ink-3 font-Scheherazade_New">
                          {surah.arabic}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Verse matches */}
          {verseResults.length > 0 && (
            <div className="p-1.5">
              <p className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-ink-3 font-english">
                {t("verses")}
              </p>
              {verseResults.map((result, idx) => {
                const [surahId, verseNum] = result.verse_key.split(":");
                const translationText =
                  result.translations?.[0]?.text?.replace(/<[^>]*>/g, "") || "";
                const itemIdx = verseStartIdx + idx;
                const isSelected = activeIndex === itemIdx;
                return (
                  <button
                    key={result.verse_key}
                    onClick={() => navigate(`/${surahId}?verse=${verseNum}`)}
                    onMouseEnter={() => setActiveIndex(itemIdx)}
                    className={`w-full text-start p-2.5 rounded-lg transition-colors duration-150 ${
                      isSelected ? "bg-ink/[0.07]" : "hover:bg-ink/5"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Badge variant="emerald" className="mt-0.5 shrink-0">
                        {result.verse_key}
                      </Badge>
                      <div className="min-w-0 flex-1">
                        <p
                          lang="ar"
                          dir="rtl"
                          className="text-base text-ink font-Scheherazade_New leading-relaxed truncate"
                        >
                          {result.text}
                        </p>
                        {translationText && (
                          <p dir="ltr" lang="en" className="text-start text-xs text-ink-3 font-english truncate mt-0.5">
                            {translationText}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* See all results link */}
          {query.trim().length >= 3 && !directJump && (
            <button
              onClick={() =>
                navigate(`/search?q=${encodeURIComponent(query.trim())}`)
              }
              className="w-full p-3 text-center text-xs text-accent
                hover:bg-ink/5 transition-colors duration-150 border-t border-line font-english"
            >
              {t("seeAllResults", { query: query.trim() })}
            </button>
          )}

          {/* Loading state */}
          {searching &&
            verseResults.length === 0 &&
            filteredSurahs.length === 0 && (
              <div className="py-8 text-center">
                <p className="text-sm text-ink-3 font-english">
                  {t("searching")}
                </p>
              </div>
            )}

          {/* No results */}
          {query.trim().length >= 3 && !searching && !hasResults && (
            <div className="py-8 text-center">
              <p className="text-sm text-ink-3 font-english">
                {t("noResults")}
              </p>
            </div>
          )}

          {/* Empty state */}
          {query === "" && (
            <div className="py-12 px-6 text-center">
              <p className="text-sm text-ink-2 font-english">
                {t("searchQuran")}
              </p>
              <p className="mt-1 text-xs text-ink-3 font-english text-pretty">
                {t("searchByName")}
              </p>
            </div>
          )}

          {/* Typing hint */}
          {query.trim().length > 0 &&
            query.trim().length < 3 &&
            !directJump &&
            filteredSurahs.length === 0 && (
              <div className="py-8 text-center">
                <p className="text-xs text-ink-3 font-english">
                  {t("typeAtLeast")}
                </p>
              </div>
            )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
