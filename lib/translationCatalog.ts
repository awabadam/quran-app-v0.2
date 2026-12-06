"use client";
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { stripHtml } from "@/lib/quranText";
import { getLocaleTafsir, getLocaleTranslation } from "@/lib/translations";
import { useSettings } from "@/context/SettingsContext";

/*
 * Translation and tafsir catalogues from api.quran.com, and per-surah
 * translation text for a reader-chosen resource. Client-side only.
 */

const API = "https://api.quran.com/api/v4";

export type ResourceKind = "translations" | "tafsirs";

export interface QuranResource {
  id: number;
  name: string;
  author: string;
  /** Lower-cased English language name from the API, e.g. "urdu". */
  languageName: string;
  /** BCP-47 code when known ("ur"), else undefined. */
  lang?: string;
}

/** api.quran.com language names → ISO codes (its own `direction` field is unreliable). */
const LANG_CODES: Record<string, string> = {
  albanian: "sq", amazigh: "zgh", amharic: "am", arabic: "ar", assamese: "as", azeri: "az",
  bambara: "bm", bengali: "bn", bosnian: "bs", bulgarian: "bg", "central khmer": "km",
  chechen: "ce", chinese: "zh", czech: "cs", dari: "prs", divehi: "dv",
  "divehi, dhivehi, maldivian": "dv", dutch: "nl", english: "en", finnish: "fi", french: "fr",
  ganda: "lg", german: "de", gujarati: "gu", hausa: "ha", hebrew: "he", hindi: "hi",
  indonesian: "id", italian: "it", japanese: "ja", kannada: "kn", kazakh: "kk",
  kinyarwanda: "rw", korean: "ko", kurdish: "ku", malay: "ms", malayalam: "ml", maranao: "mrn",
  marathi: "mr", nepali: "ne", norwegian: "no", oromo: "om", pashto: "ps", persian: "fa",
  polish: "pl", portuguese: "pt", romanian: "ro", russian: "ru", sindhi: "sd",
  "sinhala, sinhalese": "si", somali: "so", spanish: "es", swahili: "sw", swedish: "sv",
  tagalog: "tl", tajik: "tg", tamil: "ta", tatar: "tt", telugu: "te", thai: "th",
  turkish: "tr", "uighur, uyghur": "ug", ukrainian: "uk", urdu: "ur", uzbek: "uz",
  vietnamese: "vi", "yau,yuw": "yao", yoruba: "yo",
};

const RTL_LANGS = new Set(["ar", "ur", "fa", "prs", "ps", "he", "ug", "dv", "sd", "ku"]);

export function langCodeFor(languageName: string): string | undefined {
  return LANG_CODES[languageName.trim().toLowerCase()];
}

/** Arabic-script / Hebrew / Thaana letters vs Latin-ish letters in a sample of text. */
export function detectDir(sample: string, lang?: string): "rtl" | "ltr" {
  const rtl = (sample.match(/[֐-ࣿיִ-﷿ﹰ-﻿ހ-޿]/g) || []).length;
  const ltr = (sample.match(/[A-Za-zÀ-ɏЀ-ӿऀ-෿฀-๿぀-鿿가-힯]/g) || []).length;
  if (rtl + ltr === 0) return lang && RTL_LANGS.has(lang) ? "rtl" : "ltr";
  return rtl > ltr ? "rtl" : "ltr";
}

/** Localised language name ("Urdu" / "الأردية" / "Urduca"), falling back to the API's name. */
export function languageLabel(r: Pick<QuranResource, "languageName" | "lang">, locale: string): string {
  if (r.lang) {
    try {
      const name = new Intl.DisplayNames([locale], { type: "language" }).of(r.lang);
      if (name && name !== r.lang) return name;
    } catch {}
  }
  const raw = r.languageName.split(",")[0];
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

// ─── Catalogues ───────────────────────────────────────────────

const CATALOGUE_TTL = 7 * 24 * 60 * 60 * 1000;
const catalogueCache: Partial<Record<ResourceKind, QuranResource[]>> = {};
const cataloguePending: Partial<Record<ResourceKind, Promise<QuranResource[]>>> = {};

function normalise(item: any): QuranResource {
  const languageName = String(item.language_name || "").trim().toLowerCase();
  return {
    id: Number(item.id),
    name: String(item.translated_name?.name || item.name || "").trim(),
    author: String(item.author_name || "").trim(),
    languageName,
    lang: langCodeFor(languageName),
  };
}

export function fetchCatalogue(kind: ResourceKind): Promise<QuranResource[]> {
  const cached = catalogueCache[kind];
  if (cached) return Promise.resolve(cached);
  const storageKey = `quran-catalogue-${kind}`;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const { at, items } = JSON.parse(raw);
      if (Date.now() - at < CATALOGUE_TTL && Array.isArray(items) && items.length) {
        catalogueCache[kind] = items;
        return Promise.resolve(items);
      }
    }
  } catch {}

  cataloguePending[kind] ??= fetch(`${API}/resources/${kind}`)
    .then((res) => {
      if (!res.ok) throw new Error(`catalogue ${res.status}`);
      return res.json();
    })
    .then((data) => {
      const items = ((data?.[kind] as any[]) || []).map(normalise).filter((r) => r.id && r.name);
      if (!items.length) throw new Error("empty catalogue");
      catalogueCache[kind] = items;
      try {
        localStorage.setItem(storageKey, JSON.stringify({ at: Date.now(), items }));
      } catch {}
      return items;
    })
    .finally(() => {
      delete cataloguePending[kind];
    });
  return cataloguePending[kind]!;
}

/** The catalogue (null while loading / on error). Pass `enabled=false` to skip the fetch. */
export function useCatalogue(kind: ResourceKind, enabled = true) {
  const [items, setItems] = useState<QuranResource[] | null>(() => catalogueCache[kind] ?? null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled || items) return;
    let cancel = false;
    fetchCatalogue(kind)
      .then((list) => !cancel && setItems(list))
      .catch(() => !cancel && setError(true));
    return () => {
      cancel = true;
    };
  }, [kind, enabled, items]);
  return { items, error };
}

/** Display name: translations go by author ("Abdul Haleem"), tafsirs by title ("Tafsir al-Tabari"). */
export function resourceLabel(kind: ResourceKind, r: QuranResource): string {
  return kind === "translations" ? r.author || r.name : r.name || r.author;
}

/**
 * The reader's translation / tafsir: their saved choice, or the locale default.
 * `label` is empty only while a non-default choice's catalogue is loading (or failed).
 */
export function useActiveResource(kind: ResourceKind) {
  const locale = useLocale();
  const { translationId, tafsirId } = useSettings();
  const localeTranslation = getLocaleTranslation(locale);
  const fallback: { id: number; name: string; lang?: string } =
    kind === "translations"
      ? { id: localeTranslation.id, name: localeTranslation.name, lang: localeTranslation.language }
      : getLocaleTafsir(locale);
  const chosen = kind === "translations" ? translationId : tafsirId;
  const isDefault = chosen === null || chosen === fallback.id;
  const { items } = useCatalogue(kind, !isDefault);
  const resource = isDefault ? undefined : items?.find((r) => r.id === chosen);
  return {
    id: isDefault ? fallback.id : (chosen as number),
    isDefault,
    label: isDefault ? fallback.name : resource ? resourceLabel(kind, resource) : "",
    lang: isDefault ? fallback.lang : resource?.lang,
    resource,
    defaultId: fallback.id,
    defaultLabel: fallback.name,
    defaultLang: fallback.lang,
  };
}

// ─── Chapter translation ──────────────────────────────────────

export interface ChapterTranslation {
  map: Record<string, string>;
  dir: "rtl" | "ltr";
}

const chapterCache = new Map<string, ChapterTranslation>();

/** One translation for a whole surah via `verses/by_chapter`, footnotes stripped. Throws on failure. */
export async function fetchChapterTranslation(
  surahId: number,
  translationId: number,
  lang?: string
): Promise<ChapterTranslation> {
  const key = `${translationId}:${surahId}`;
  const cached = chapterCache.get(key);
  if (cached) return cached;

  const map: Record<string, string> = {};
  let page = 1;
  for (let i = 0; i < 8; i++) {
    const res = await fetch(
      `${API}/verses/by_chapter/${surahId}?translations=${translationId}&fields=&per_page=300&page=${page}`
    );
    if (!res.ok) throw new Error(`translation ${res.status}`);
    const data = await res.json();
    for (const v of data?.verses || []) {
      const text = stripHtml(v.translations?.[0]?.text || "").replace(/\s+/g, " ").trim();
      if (v.verse_key && text) map[v.verse_key] = text;
    }
    const next = data?.pagination?.next_page;
    if (!next) break;
    page = next;
  }
  const values = Object.values(map);
  if (!values.length) throw new Error("empty translation");

  const result: ChapterTranslation = { map, dir: detectDir(values.slice(0, 3).join(" "), lang) };
  chapterCache.set(key, result);
  return result;
}
