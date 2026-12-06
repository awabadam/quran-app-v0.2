export function stripHtml(html: string): string {
  return html
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ ]{2,}/g, " ")
    .trim();
}

const tafsirCache = new Map<string, Record<string, string>>();

/** A tafsir (default Ibn Kathir / Muyassar, or the reader's choice) from `/tafsirs/:id/by_chapter/:surah`, keyed by verse_key. */
export async function fetchChapterTafsir(
  surahId: number,
  tafsirId: number
): Promise<Record<string, string>> {
  const cacheKey = `${tafsirId}:${surahId}`;
  const cached = tafsirCache.get(cacheKey);
  if (cached) return cached;

  const map: Record<string, string> = {};
  let page = 1;

  for (let i = 0; i < 12; i++) {
    const res = await fetch(
      `https://api.quran.com/api/v4/tafsirs/${tafsirId}/by_chapter/${surahId}?per_page=50&page=${page}`
    );
    if (!res.ok) break;
    const data = await res.json();
    for (const item of data.tafsirs || []) {
      if (item.verse_key && item.text) map[item.verse_key] = stripHtml(item.text);
    }
    const next = data.pagination?.next_page;
    if (!next) break;
    page = next;
  }

  // Don't remember failures: an empty map would stick for the whole session.
  if (Object.keys(map).length) tafsirCache.set(cacheKey, map);
  return map;
}
