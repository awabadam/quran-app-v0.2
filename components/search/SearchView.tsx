"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Clock, Loader2, Search, X } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import AyahMarker from "@/components/AyahMarker";
import { getLocaleTranslation } from "@/lib/translations";
import { surahs } from "@/lib/surahs";
import { cn } from "@/lib/utils";
import { matchSurahs, parseVerseJump, verseCount, wantsTextSearch, type Surah } from "./smartQuery";
import { highlightRuns, searchVerses, type SearchResult } from "./api";

const RECENT_KEY = "quran-recent-searches";
const RECENT_MAX = 6;
const DEBOUNCE_MS = 350;

const surahById = new Map(surahs.map((s) => [s.id, s]));

type Status = "idle" | "loading" | "done" | "error" | "offline";

interface Results {
  query: string;
  items: SearchResult[];
  total: number;
  page: number;
  totalPages: number;
}

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  try {
    if (list.length) localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    else localStorage.removeItem(RECENT_KEY);
  } catch {}
}

/** The URL for a query on the current locale's /search (keeps the locale prefix). */
function urlFor(q: string) {
  const params = new URLSearchParams(window.location.search);
  params.delete("page");
  if (q) params.set("q", q);
  else params.delete("q");
  const qs = params.toString();
  return `${window.location.pathname}${qs ? `?${qs}` : ""}`;
}

function Highlighted({ html, arabic }: { html: string; arabic?: boolean }) {
  return (
    <>
      {highlightRuns(html).map((r, i) =>
        r.hit ? (
          <mark
            key={i}
            className={arabic ? "bg-transparent text-accent" : "bg-accent-soft text-ink rounded-sm px-0.5"}
          >
            {r.text}
          </mark>
        ) : (
          <span key={i}>{r.text}</span>
        ),
      )}
    </>
  );
}

function ResultSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-10 pt-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-pulse motion-reduce:animate-none">
          <div className="h-3 w-24 rounded bg-ink/[0.06]" />
          <div className="mt-4 ms-auto h-5 w-[85%] rounded bg-ink/[0.06]" />
          <div className="mt-3 ms-auto h-5 w-[60%] rounded bg-ink/[0.06]" />
          <div className="mt-5 h-3.5 w-full rounded bg-ink/[0.05]" />
          <div className="mt-2 h-3.5 w-[70%] rounded bg-ink/[0.05]" />
        </div>
      ))}
    </div>
  );
}

const sectionLabel = "text-[13px] font-english text-ink-3";
const chip =
  "h-9 inline-flex items-center px-3.5 rounded-full bg-ink/[0.04] text-[13px] text-ink-2 font-english " +
  "hover:bg-ink/[0.08] hover:text-ink transition-colors";
const row =
  "flex items-center gap-4 -mx-3 px-3 py-3 rounded-xl transition-colors hover:bg-ink/[0.04] focus-visible:bg-ink/[0.04]";

export default function SearchView() {
  const t = useTranslations("search");
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const translationLang = getLocaleTranslation(locale).language;

  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(q);
  // The last query this component wrote to the URL: an incoming q that differs came from
  // outside (Back/Forward, the ⌘K palette), so the input follows it.
  const selfCommitted = useRef(q);
  useEffect(() => {
    if (q !== selfCommitted.current) {
      setDraft(q);
      selfCommitted.current = q;
    }
  }, [q]);

  const commit = useCallback(
    (next: string, mode: "push" | "replace") => {
      const v = next.trim();
      if (v === (new URLSearchParams(window.location.search).get("q") ?? "").trim()) return;
      selfCommitted.current = v;
      window.history[mode === "push" ? "pushState" : "replaceState"](null, "", urlFor(v));
    },
    [],
  );

  // Typing settles into the URL without stacking history entries.
  useEffect(() => {
    const v = draft.trim();
    if (v === selfCommitted.current) return;
    const id = setTimeout(() => commit(v, "replace"), v ? DEBOUNCE_MS : 0);
    return () => clearTimeout(id);
  }, [draft, commit]);

  // ---- recent searches ----
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(readRecent()), []);
  const remember = useCallback((query: string) => {
    const v = query.trim();
    if (!v) return;
    setRecent((prev) => {
      const next = [v, ...prev.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, RECENT_MAX);
      writeRecent(next);
      return next;
    });
  }, []);
  const clearRecent = () => {
    setRecent([]);
    writeRecent([]);
  };

  // ---- smart matches (instant, from the draft) ----
  const jump = useMemo(() => parseVerseJump(draft), [draft]);
  const surahMatches = useMemo(() => (jump ? [] : matchSurahs(draft, 4)), [draft, jump]);

  // ---- verse text search (from the committed q) ----
  const textQuery = wantsTextSearch(q) ? q : "";
  const [status, setStatus] = useState<Status>("idle");
  const [results, setResults] = useState<Results | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    setLoadingMore(false);
    setMoreFailed(false);
    if (!textQuery) {
      setStatus("idle");
      setResults(null);
      return;
    }
    const ctrl = new AbortController();
    setStatus("loading");
    searchVerses(textQuery, 1, locale, ctrl.signal)
      .then((data) => {
        if (id !== requestId.current) return;
        setResults({ query: textQuery, items: data.results, total: data.total, page: 1, totalPages: data.totalPages });
        setStatus("done");
      })
      .catch((err) => {
        if (id !== requestId.current || (err as Error)?.name === "AbortError") return;
        setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error");
      });
    return () => ctrl.abort();
  }, [textQuery, locale, attempt]);

  const loadMore = async () => {
    if (!results || loadingMore) return;
    const id = requestId.current;
    setLoadingMore(true);
    setMoreFailed(false);
    remember(results.query);
    try {
      const data = await searchVerses(results.query, results.page + 1, locale);
      if (id !== requestId.current) return;
      setResults((prev) => {
        if (!prev) return prev;
        const seen = new Set(prev.items.map((r) => r.verse_key));
        return {
          ...prev,
          items: [...prev.items, ...data.results.filter((r) => !seen.has(r.verse_key))],
          page: prev.page + 1,
          totalPages: data.totalPages || prev.totalPages,
        };
      });
    } catch {
      if (id === requestId.current) setMoreFailed(true);
    } finally {
      if (id === requestId.current) setLoadingMore(false);
    }
  };

  const go = (path: string) => {
    remember(draft);
    router.push(path);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = draft.trim();
    if (!v) return;
    if (jump) return go(jump.path);
    if (!wantsTextSearch(v) && surahMatches.length === 1) return go(`/${surahMatches[0].id}`);
    commit(v, "push");
    remember(v);
    inputRef.current?.blur();
  };

  const run = (v: string) => {
    setDraft(v);
    commit(v, "push");
    remember(v);
  };

  const surahLabel = (s: Surah) => (locale === "ar" ? s.arabic : s.name);
  const examples = [...t("examples").split(","), ...t("smartExamples").split(",")]
    .map((w) => w.trim())
    .filter(Boolean);

  const pending = draft.trim() !== q || status === "loading";
  const showText = wantsTextSearch(draft);
  const hasSmart = !!jump || surahMatches.length > 0;

  const exampleChips = (
    <div className="flex flex-wrap gap-2">
      {examples.map((w) => (
        <button key={w} type="button" dir="auto" onClick={() => run(w)} className={chip}>
          {w}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <form onSubmit={onSubmit} role="search" className="relative">
        <span className="pointer-events-none absolute inset-y-0 start-4 flex items-center text-ink-3">
          {showText && pending ? (
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Search className="size-4" aria-hidden="true" />
          )}
        </span>
        <input
          ref={inputRef}
          type="search"
          name="q"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t("pagePlaceholder")}
          aria-label={t("pageTitle")}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={!q}
          dir="auto"
          className="w-full h-12 rounded-xl bg-ink/[0.04] border border-transparent px-11
            text-[15px] text-ink placeholder:text-ink-3 font-english outline-none transition-colors
            hover:bg-ink/[0.06] focus:bg-transparent focus:border-accent-line
            [&::-webkit-search-cancel-button]:appearance-none"
        />
        {draft && (
          <button
            type="button"
            onClick={() => {
              setDraft("");
              inputRef.current?.focus();
            }}
            aria-label={t("clearQuery")}
            className="absolute inset-y-0 end-1.5 my-auto size-9 rounded-lg flex items-center justify-center
              text-ink-3 hover:text-ink hover:bg-ink/[0.06] transition-colors"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </form>

      {/* Nothing typed: recent searches, then things to try */}
      {!draft.trim() && (
        <div className="mt-8 space-y-8">
          {recent.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-1">
                <h2 className={sectionLabel}>{t("recent")}</h2>
                <button
                  type="button"
                  onClick={clearRecent}
                  className="text-[13px] font-english text-ink-3 hover:text-ink transition-colors"
                >
                  {t("clearRecent")}
                </button>
              </div>
              <ul>
                {recent.map((r) => (
                  <li key={r}>
                    <button type="button" onClick={() => run(r)} className={cn(row, "w-full py-2.5 text-start")}>
                      <Clock className="size-4 text-ink-4 shrink-0" aria-hidden="true" />
                      <span dir="auto" className="flex-1 min-w-0 truncate text-[15px] text-ink-2 font-english">
                        {r}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className={cn(sectionLabel, "mb-3")}>{t("tryLabel")}</h2>
            {exampleChips}
          </section>
        </div>
      )}

      {/* Direct jumps: a verse reference, or surahs by number or name */}
      {hasSmart && (
        <section className="mt-8" aria-label={t("goTo")}>
          <h2 className={cn(sectionLabel, "mb-1")}>{t("goTo")}</h2>
          <ul>
            {jump && (
              <li>
                <Link href={jump.path} onClick={() => remember(draft)} className={row}>
                  <AyahMarker number={jump.verse} className="text-2xl w-10 text-center shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] text-ink font-english font-medium">
                      {t("jumpVerse", { surah: surahLabel(jump.surah), verse: jump.verse })}
                    </span>
                    <span className="block text-[13px] text-ink-3 font-english">
                      <span dir="ltr" className="tabular-nums">{jump.surah.id}:{jump.verse}</span>
                      {" · "}
                      {t("openInReader")}
                    </span>
                  </span>
                  {locale !== "ar" && (
                    <span lang="ar" dir="rtl" className="hidden sm:block font-Scheherazade_New text-xl text-ink-3">
                      {jump.surah.arabic}
                    </span>
                  )}
                  <ArrowUpRight className="size-4 text-ink-3 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
              </li>
            )}
            {surahMatches.map((s) => (
              <li key={s.id}>
                <Link href={`/${s.id}`} onClick={() => remember(draft)} className={row}>
                  <span className="w-10 shrink-0 text-center text-sm text-ink-3 font-english tabular-nums">{s.id}</span>
                  <span className="flex-1 min-w-0">
                    <bdi className="block text-[15px] text-ink font-english font-medium">{surahLabel(s)}</bdi>
                    <span className="block text-[13px] text-ink-3 font-english">
                      {t("versesCount", { count: verseCount(s.id) })}
                    </span>
                  </span>
                  {locale !== "ar" && (
                    <span lang="ar" dir="rtl" className="font-Scheherazade_New text-xl text-ink-2">
                      {s.arabic}
                    </span>
                  )}
                  <ArrowUpRight className="size-4 text-ink-3 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Too short to search, and no surah or verse matches it (e.g. "2:999") */}
      {draft.trim() && !hasSmart && !showText && (
        <div className="mt-8">
          <p className="text-[15px] text-ink font-english">{t("noResultsFor", { query: draft.trim() })}</p>
          <p className="mt-1 mb-6 text-sm text-ink-3 font-english text-pretty">{t("trySearching")}</p>
          {exampleChips}
        </div>
      )}

      {/* Verse text search */}
      {showText && (
        <section className={cn(hasSmart ? "mt-10" : "mt-6")} aria-label={t("results")} aria-busy={pending}>
          {(status === "error" || status === "offline") && !pending ? (
            <div role="alert" className="pt-4">
              <p className="text-[15px] text-ink font-english">
                {status === "offline" ? t("offlineTitle") : t("errorTitle")}
              </p>
              <p className="mt-1 text-sm text-ink-3 font-english text-pretty">
                {status === "offline" ? t("offlineBody") : t("errorBody")}
              </p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className={cn(chip, "mt-5")}>
                {t("retry")}
              </button>
            </div>
          ) : pending && !results?.items.length ? (
            <ResultSkeleton />
          ) : !results || (results.total === 0 && hasSmart) ? null : results.total === 0 ? (
            <div className="pt-4">
              <p className="text-[15px] text-ink font-english">{t("noResultsFor", { query: results.query })}</p>
              <p className="mt-1 mb-6 text-sm text-ink-3 font-english text-pretty">{t("trySearching")}</p>
              {exampleChips}
            </div>
          ) : (
            <div className={cn("transition-opacity", pending && "opacity-50")}>
              <p className={cn(sectionLabel, "tabular-nums")} aria-live="polite">
                {t("resultsCount", { count: results.total })}
              </p>
              <ol>
                {results.items.map((r) => {
                  const [sid, vid] = r.verse_key.split(":").map(Number);
                  const s = surahById.get(sid);
                  const translation = r.translations?.[0]?.text;
                  return (
                    <li key={r.verse_key}>
                      <Link
                        href={`/${sid}?verse=${vid}`}
                        onClick={() => remember(results.query)}
                        className="block -mx-3 px-3 py-5 rounded-xl transition-colors hover:bg-ink/[0.04] focus-visible:bg-ink/[0.04]"
                      >
                        <p className="text-[13px] font-english text-ink-3">
                          {s && <bdi className="text-ink-2 font-medium me-2">{surahLabel(s)}</bdi>}
                          <span dir="ltr" className="tabular-nums">{r.verse_key}</span>
                        </p>
                        <p lang="ar" dir="rtl" className="mt-2 font-Scheherazade_New text-arabic-base md:text-arabic-lg text-ink text-start text-pretty">
                          <Highlighted html={r.highlighted || r.text} arabic />{" "}
                          <AyahMarker number={vid} />
                        </p>
                        {translation && (
                          <p
                            dir={translationLang === "ar" ? "rtl" : "ltr"}
                            lang={translationLang}
                            className="mt-2 text-[15px] text-ink-2 font-english leading-relaxed text-pretty text-start"
                          >
                            <Highlighted html={translation} />
                          </p>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ol>

              {results.items.length < results.total && results.page < results.totalPages && (
                <div className="mt-6 flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className={cn(chip, "h-10 px-5 gap-2 disabled:opacity-60")}
                  >
                    {loadingMore && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                    {moreFailed ? t("retry") : t("loadMore")}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
