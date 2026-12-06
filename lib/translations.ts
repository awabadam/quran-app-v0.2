export interface LocaleTranslationConfig {
  id: number;
  language: string;
  name: string;
}

const LOCALE_TRANSLATIONS: Record<string, LocaleTranslationConfig> = {
  en: {
    id: 20,
    language: "en",
    name: "Saheeh International",
  },
  tr: {
    id: 77,
    language: "tr",
    name: "Diyanet İşleri",
  },
  ar: {
    id: 20,
    language: "en",
    name: "Saheeh International",
  },
};

export function getLocaleTranslation(locale: string): LocaleTranslationConfig {
  return LOCALE_TRANSLATIONS[locale] ?? LOCALE_TRANSLATIONS.en;
}

/** Tafsir resource on api.quran.com. Arabic uses the concise Muyassar; other locales use Ibn Kathir (abridged). */
const LOCALE_TAFSIRS: Record<string, { id: number; name: string }> = {
  en: { id: 169, name: "Ibn Kathir" },
  tr: { id: 169, name: "Ibn Kathir" },
  ar: { id: 16, name: "التفسير الميسر" },
};

export function getLocaleTafsir(locale: string): { id: number; name: string } {
  return LOCALE_TAFSIRS[locale] ?? LOCALE_TAFSIRS.en;
}
