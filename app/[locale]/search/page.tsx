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

function renderHighlightedTranslation(html: string) {
  // Split only on <em>...</em> highlight tags and strip all other HTML tags to prevent XSS
  const parts = html.split(/(<em>[\s\S]*?<\/em>)/gi);
  return parts.map((part, idx) => {
    const emMatch = part.match(/^<em>([\s\S]*?)<\/em>$/i);
    if (emMatch) {
      const clean = decodeBasicEntities(emMatch[1].replace(/<[^>]*>/g, ""));
      return (
        <em key={idx} className="text-white not-italic font-medium">
          {clean}
        </em>
      );
    }
    const clean = decodeBasicEntities(part.replace(/<[^>]*>/g, ""));
    return clean ? <span key={idx}>{clean}</span> : null;
  });
}

async function searchQuran(query: string, page: number, locale: string): Promise<SearchResponse | null> {
  if (!query) return null;

  try {
    const searchLang = getLocaleTranslation(locale).language;
    const langParam = hasArabic(query) ? "" : `&language=${searchLang}`;
    const res = await fetch(
      `https://api.quran.com/api/v4/search?q=${encodeURIComponent(query)}${langParam}&size=10&page=${page}`,
      { next: { revalidate: 3600 } }
    );

    if (!res.ok) return null;
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text);
  } catch {
    return null;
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
  const data = await searchQuran(query, page, locale);

  return (
    <PageShell size="narrow">
      <PageHeader
        title={t("pageTitle")}
        subtitle={t("searchByTranslation")}
      />

      {/* Search input */}
      <form action={`/${locale}/search`} method="GET" className="mb-8">
        <div className="relative">
          <svg
            className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35 pointer-events-none"
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <Input
            name="q"
            defaultValue={query}
            placeholder={t("pagePlaceholder")}
            autoFocus
            className="ps-11"
          />
        </div>
      </form>

      {/* Results */}
      {data && data.search.total_results > 0 && (
        <>
          <p className="text-xs text-white/45 font-english mb-5">
            {t("resultsFor", { count: data.search.total_results, query })}
          </p>

          <div className="space-y-3">
            {data.search.results.map((result) => {
              const [surahId, verseNum] = result.verse_key.split(":");
              const translationHtml = result.translations[0]?.text || "";

              return (
                <Link
                  key={result.verse_key}
                  href={`/${surahId}?verse=${verseNum}`}
                  className="block p-4 rounded-2xl
                    bg-white/[0.02] border border-white/[0.06]
                    hover:bg-white/[0.04]
                    transition-colors"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-english text-white/40 tabular-nums">
                      {result.verse_key}
                    </span>
                  </div>
                  <p dir="rtl" className="text-white/85 font-Scheherazade_New text-lg leading-loose mb-2">
                    {result.text}
                  </p>
                  <p className="text-sm text-white/50 font-english leading-relaxed">
                    {renderHighlightedTranslation(translationHtml)}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          {data.search.total_pages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-10 font-english">
              {page > 1 && (
                <Link
                  href={`/search?q=${encodeURIComponent(query)}&page=${page - 1}`}
                  className="px-4 py-2 rounded-xl text-sm
                    bg-white/[0.03] border border-white/[0.06]
                    text-white/70 hover:text-white hover:bg-white/[0.06]
                    transition-all duration-200"
                >
                  {t("previous")}
                </Link>
              )}
              <span className="text-sm text-white/45 tabular-nums">
                {t("pageOf", { page, total: data.search.total_pages })}
              </span>
              {page < data.search.total_pages && (
                <Link
                  href={`/search?q=${encodeURIComponent(query)}&page=${page + 1}`}
                  className="px-4 py-2 rounded-xl text-sm
                    bg-white/[0.03] border border-white/[0.06]
                    text-white/70 hover:text-white hover:bg-white/[0.06]
                    transition-all duration-200"
                >
                  {t("next")}
                </Link>
              )}
            </div>
          )}
        </>
      )}

      {/* No results */}
      {data && data.search.total_results === 0 && (
        <div className="text-center py-20 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
          <p className="text-white/70 font-english text-sm">
            {t("noResultsFor", { query })}
          </p>
          <p className="text-xs text-white/35 font-english mt-1">
            {t("trySearching")}
          </p>
        </div>
      )}

      {/* Empty state */}
      {!query && (
        <div className="text-center py-20 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
          <p className="text-white/55 font-english text-sm">
            {t("searchByTranslation")}
          </p>
        </div>
      )}
    </PageShell>
  );
}
