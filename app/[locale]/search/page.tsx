import { Link } from "@/i18n/navigation";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getLocaleTranslation } from "@/lib/translations";
import { PageShell, PageHeader } from "@/components/PageShell";
import { Input } from "@/components/ui/input";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "search" });
  return {
    title: t("pageTitle"),
    description: t("pageDescription"),
  };
}

interface SearchResult {
  verse_key: string;
  text: string;
  highlighted?: string | null;
  translations: { text: string; name: string }[];
}

interface SearchResponse {
  search: {
    query: string;
    total_results: number;
    current_page: number;
    total_pages: number;
    results: SearchResult[];
  };
}

const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function renderHighlightedTranslation(html: string, script: "latin" | "arabic" = "latin") {
  // Split only on <em>...</em> highlight tags and strip all other HTML tags to prevent XSS
  const parts = html.split(/(<em>[\s\S]*?<\/em>)/gi);
  return parts.map((part, idx) => {
    const emMatch = part.match(/^<em>([\s\S]*?)<\/em>$/i);
    if (emMatch) {
      const clean = decodeBasicEntities(emMatch[1].replace(/<[^>]*>/g, ""));
      return (
        <mark
          key={idx}
          className={script === "arabic"
            ? "bg-transparent text-accent"
            : "bg-accent-soft text-ink rounded-sm px-0.5"}
        >
          {clean}
        </mark>
      );
    }
    const clean = decodeBasicEntities(part.replace(/<[^>]*>/g, ""));
    return clean ? <span key={idx}>{clean}</span> : null;
  });
}

async function searchQuran(query: string, page: number, locale: string): Promise<SearchResponse | "error" | null> {
  if (!query) return null;

  try {
    const searchLang = getLocaleTranslation(locale).language;
    const langParam = hasArabic(query) ? "" : `&language=${searchLang}`;
    const res = await fetch(
      `https://api.quran.com/api/v4/search?q=${encodeURIComponent(query)}${langParam}&size=10&page=${page}`,
      { next: { revalidate: 3600 } }
    );

    if (!res.ok) return "error";
    const text = await res.text();
    if (!text) return "error";
    return JSON.parse(text);
  } catch {
    return "error";
  }
}

export default async function SearchPage(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations("search");

  const searchParams = await props.searchParams;
  const query = searchParams.q || "";
  const page = Math.max(1, parseInt(searchParams.page || "1", 10) || 1);
  const result = await searchQuran(query, page, locale);
  const failed = result === "error";
  const data = failed ? null : result;

  const examples = t("examples").split(",").map((w) => w.trim()).filter(Boolean);
  const searchHref = (q: string, p?: number) =>
    `/search?q=${encodeURIComponent(q)}${p && p > 1 ? `&page=${p}` : ""}`;

  const exampleChips = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[13px] text-ink-3 font-english me-1">{t("tryLabel")}</span>
      {examples.map((word) => (
        <Link
          key={word}
          href={searchHref(word)}
          dir="auto"
          className="h-8 inline-flex items-center px-3 rounded-lg border border-line bg-surface
            text-[13px] text-ink-2 hover:text-ink hover:bg-surface-2 hover:border-line-strong transition-colors"
        >
          {word}
        </Link>
      ))}
    </div>
  );

  const pagerLink =
    "h-9 inline-flex items-center px-4 rounded-lg text-sm border border-line text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors";

  return (
    <PageShell size="wide">
      <div className="mx-auto max-w-2xl">
        <PageHeader title={t("pageTitle")} subtitle={t("searchByTranslation")} />

        <form action={`/${locale}/search`} method="GET" role="search" className="mb-6">
          <div className="relative">
            <svg
              className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none"
              fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <Input
              name="q"
              defaultValue={query}
              placeholder={t("pagePlaceholder")}
              aria-label={t("pageTitle")}
              autoFocus
              className="ps-11 h-12 text-[15px]"
            />
          </div>
        </form>

        {/* Empty state: example queries that run a search */}
        {!query && exampleChips}

        {/* Results */}
        {data && data.search.total_results > 0 && (
          <>
            <p className="text-[13px] text-ink-3 font-english tabular-nums mb-2">
              {t("resultsFor", { count: data.search.total_results, query })}
            </p>

            <ol className="divide-y divide-line">
              {data.search.results.map((result) => {
                const [surahId, verseNum] = result.verse_key.split(":");
                const translationHtml = result.translations?.[0]?.text || "";

                return (
                  <li key={result.verse_key}>
                    <Link
                      href={`/${surahId}?verse=${verseNum}`}
                      className="block -mx-3 px-3 py-5 rounded-xl hover:bg-surface transition-colors"
                    >
                      <p className="text-xs font-english text-ink-3 tabular-nums mb-2">
                        <span dir="ltr">{result.verse_key}</span>
                      </p>
                      <p lang="ar" dir="rtl" className="text-ink font-Scheherazade_New text-arabic-base text-start mb-2">
                        {renderHighlightedTranslation(result.highlighted || result.text, "arabic")}
                      </p>
                      {translationHtml && (
                        <p dir="ltr" lang={locale === "tr" ? "tr" : "en"} className="text-sm text-ink-2 font-english leading-relaxed text-pretty text-start">
                          {renderHighlightedTranslation(translationHtml)}
                        </p>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ol>

            {data.search.total_pages > 1 && (
              <nav className="flex items-center justify-center gap-4 mt-10 font-english">
                {page > 1 && (
                  <Link href={searchHref(query, page - 1)} className={pagerLink}>
                    {t("previous")}
                  </Link>
                )}
                <span className="text-sm text-ink-3 tabular-nums">
                  {t("pageOf", { page, total: data.search.total_pages })}
                </span>
                {page < data.search.total_pages && (
                  <Link href={searchHref(query, page + 1)} className={pagerLink}>
                    {t("next")}
                  </Link>
                )}
              </nav>
            )}
          </>
        )}

        {/* Request failed: say so, don't pretend there were no matches */}
        {query && failed && (
          <div className="pt-6" role="alert">
            <p className="text-ink font-english text-[15px]">{t("errorTitle")}</p>
            <p className="text-sm text-ink-3 font-english mt-1 text-pretty">{t("errorBody")}</p>
          </div>
        )}

        {/* No results */}
        {query && !failed && (!data || data.search.total_results === 0) && (
          <div className="pt-6">
            <p className="text-ink font-english text-[15px]">
              {t("noResultsFor", { query })}
            </p>
            <p className="text-sm text-ink-3 font-english mt-1 mb-6 text-pretty">
              {t("trySearching")}
            </p>
            {exampleChips}
          </div>
        )}
      </div>
    </PageShell>
  );
}
