import { getLocaleTranslation } from "@/lib/translations";

export interface SearchResult {
  verse_key: string;
  text: string;
  highlighted?: string | null;
  translations?: { text: string; name: string }[];
}

export interface SearchPage {
  total: number;
  page: number;
  totalPages: number;
  results: SearchResult[];
}

// The API collapses hits from several translations into one verse, so a page of
// 50 hits yields roughly 15 verses.
export const PAGE_SIZE = 50;

const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

// Pages already fetched this session, so Back/Forward and retyping are instant.
const cache = new Map<string, SearchPage>();

export async function searchVerses(
  query: string,
  page: number,
  locale: string,
  signal?: AbortSignal,
): Promise<SearchPage> {
  const lang = hasArabic(query) ? "" : `&language=${getLocaleTranslation(locale).language}`;
  const url = `https://api.quran.com/api/v4/search?q=${encodeURIComponent(query)}${lang}&size=${PAGE_SIZE}&page=${page}`;
  const hit = cache.get(url);
  if (hit) return hit;

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`search ${res.status}`);
  const body = await res.text();
  if (!body) throw new Error("search: empty body");
  const s = JSON.parse(body)?.search;
  const data: SearchPage = {
    total: s?.total_results ?? 0,
    page: s?.current_page ?? page,
    totalPages: s?.total_pages ?? 0,
    results: Array.isArray(s?.results) ? s.results : [],
  };
  cache.set(url, data);
  return data;
}

/** Decode the few entities the API emits. */
function decode(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** Split API HTML into plain and <em>-highlighted runs; every other tag is dropped (no HTML is rendered). */
export function highlightRuns(html: string): { text: string; hit: boolean }[] {
  return html
    .split(/(<em>[\s\S]*?<\/em>)/gi)
    .map((part) => {
      const em = part.match(/^<em>([\s\S]*?)<\/em>$/i);
      const text = decode((em ? em[1] : part).replace(/<[^>]*>/g, ""));
      return { text, hit: !!em };
    })
    .filter((r) => r.text);
}

/** Plain text of API HTML (no tags, entities decoded). */
export function plainText(html: string) {
  return decode(html.replace(/<[^>]*>/g, ""));
}
