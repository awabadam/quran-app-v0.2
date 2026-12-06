import { surahs, VERSE_COUNTS } from "@/lib/surahs";

/**
 * "Smart" readings of a search query, shared by /search and the ⌘K palette:
 * a verse reference ("2:255", "18 10", "٢:٢٥٥", "kahf 10") becomes a direct
 * jump, and a surah number or name ("18", "kahf", "الكهف") matches surahs.
 */

export type Surah = (typeof surahs)[number];

export interface VerseJump {
  surah: Surah;
  verse: number;
  path: string;
}

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;

/** Arabic-Indic (and Persian) digits to ASCII. */
function asciiDigits(s: string) {
  return s.replace(ARABIC_DIGITS, (d) => {
    const c = d.charCodeAt(0);
    return String(c >= 0x06f0 ? c - 0x06f0 : c - 0x0660);
  });
}

/** Lowercase Latin letters only, without the article ("Al-Kahf" → "kahf"). */
function latinKey(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036F]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

const ARTICLE = /^(al|an|ar|as|ash|at|ad|adh|az|ath)(?=[a-z]{3})/;
function stripArticle(key: string) {
  return key.replace(ARTICLE, "");
}

/** Arabic without tashkeel/tatweel, with alef/ya/ta-marbuta unified and no "سورة". */
function arabicKey(s: string) {
  return s
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/^\s*سوره\s+/, "")
    .replace(/\s+/g, "");
}

const hasArabicLetters = (s: string) => /[\u0600-\u06FF]/.test(s.replace(ARABIC_DIGITS, ""));

const SURAH_KEYS = surahs.map((s) => {
  const full = latinKey(s.name);
  return { surah: s, full, bare: stripArticle(full), arabic: arabicKey(s.arabic) };
});

export function verseCount(surahId: number) {
  return VERSE_COUNTS[surahId - 1] ?? 0;
}

/** Surahs whose number or name matches the query, best matches first. */
export function matchSurahs(query: string, limit = 5): Surah[] {
  const q = asciiDigits(query.trim());
  if (!q) return [];

  if (/^\d{1,3}$/.test(q)) {
    const s = surahs.find((x) => x.id === Number(q));
    return s ? [s] : [];
  }

  const scored: { surah: Surah; score: number }[] = [];
  if (hasArabicLetters(q)) {
    const key = arabicKey(q);
    if (!key) return [];
    for (const k of SURAH_KEYS) {
      if (k.arabic === key) scored.push({ surah: k.surah, score: 0 });
      else if (k.arabic.startsWith(key)) scored.push({ surah: k.surah, score: 1 });
      else if (key.length >= 2 && k.arabic.includes(key)) scored.push({ surah: k.surah, score: 2 });
    }
  } else {
    const full = latinKey(q);
    if (full.length < 2) return [];
    const bare = stripArticle(full);
    for (const k of SURAH_KEYS) {
      if (k.full === full || k.bare === bare) scored.push({ surah: k.surah, score: 0 });
      else if (k.full.startsWith(full) || k.bare.startsWith(bare)) scored.push({ surah: k.surah, score: 1 });
      else if (full.length >= 3 && k.full.includes(full)) scored.push({ surah: k.surah, score: 2 });
    }
  }
  return scored
    .sort((a, b) => a.score - b.score || a.surah.id - b.surah.id)
    .slice(0, limit)
    .map((x) => x.surah);
}

/** A direct verse reference: "2:255", "2 255", "2.255", "٢:٢٥٥", "kahf 10", "الكهف ١٠". */
export function parseVerseJump(query: string): VerseJump | null {
  const q = asciiDigits(query.trim());

  let surah: Surah | undefined;
  let verse: number;

  const numeric = q.match(/^(\d{1,3})\s*[:\s.,/-]\s*(\d{1,3})$/);
  if (numeric) {
    surah = surahs.find((s) => s.id === Number(numeric[1]));
    verse = Number(numeric[2]);
  } else {
    const named = q.match(/^(.*?\D)\s*[:\s]\s*(\d{1,3})$/);
    if (!named) return null;
    const [best] = matchSurahs(named[1], 1);
    surah = best;
    verse = Number(named[2]);
  }

  if (!surah || verse < 1 || verse > verseCount(surah.id)) return null;
  return { surah, verse, path: `/${surah.id}?verse=${verse}` };
}

/** Verse-text search is pointless for a bare number or a verse reference. */
export function wantsTextSearch(query: string) {
  const q = asciiDigits(query.trim());
  if (q.length < (hasArabicLetters(q) ? 2 : 3)) return false;
  // Bare numbers and anything shaped like a reference ("2:999" too) are not words.
  if (/^\d+(\s*[:\s.,/-]\s*\d+)?$/.test(q)) return false;
  return !parseVerseJump(q);
}
