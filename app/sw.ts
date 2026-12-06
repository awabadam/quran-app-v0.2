import { defaultCache, PAGES_CACHE_NAME } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { CacheFirst, ExpirationPlugin, Serwist, StaleWhileRevalidate } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Localized pages are stale-while-revalidate so surahs stay readable offline.
// OfflinePrecacher writes into this same cache, so the limits are generous
// enough to hold all 114 surahs plus the other pages of every locale.
const localePages: RuntimeCaching = {
  matcher: ({ request, sameOrigin, url: { pathname } }) =>
    sameOrigin &&
    request.destination === "document" &&
    /^\/(en|ar|tr)(\/[^._]*)?$/.test(pathname),
  handler: new StaleWhileRevalidate({
    cacheName: PAGES_CACHE_NAME.html,
    plugins: [
      new ExpirationPlugin({
        maxEntries: 400,
        maxAgeSeconds: 30 * 24 * 60 * 60,
        maxAgeFrom: "last-used",
      }),
    ],
  }),
};

// Mushaf page word payloads (Pages and Book). The text never changes (the language is in
// the URL), so cache-first: a page seen once opens instantly and offline.
const quranApiPages: RuntimeCaching = {
  matcher: ({ url }) =>
    url.origin === "https://api.quran.com" &&
    url.pathname.startsWith("/api/v4/verses/by_page/"),
  handler: new CacheFirst({
    cacheName: "quran-api-pages",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 620,
        maxAgeSeconds: 30 * 24 * 60 * 60,
        maxAgeFrom: "last-used",
      }),
    ],
  }),
};

// The printed mushaf's per-page fonts (KFGQPC V2, and the V4 tajweed set under
// /fonts/quran/hafs/v4/, served by quran.com). They never change, so cache-first; a
// reader keeps only the pages they actually open, in up to both sets.
const mushafFonts: RuntimeCaching = {
  matcher: ({ url }) =>
    url.origin === "https://quran.com" && url.pathname.startsWith("/fonts/quran/"),
  handler: new CacheFirst({
    cacheName: "mushaf-fonts",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 1240,
        maxAgeSeconds: 365 * 24 * 60 * 60,
        maxAgeFrom: "last-used",
      }),
    ],
  }),
};

// Everything else read from the API (translations, tafsir, recitations, the catalogue):
// answer from cache at once and refresh behind it, rather than the default network-first
// rule, which can hold a cached translation for up to 10s on a flaky connection.
const quranApiReads: RuntimeCaching = {
  matcher: ({ url, request }) =>
    request.method === "GET" && url.origin === "https://api.quran.com" && url.pathname.startsWith("/api/v4/"),
  handler: new StaleWhileRevalidate({
    cacheName: "quran-api",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 200,
        maxAgeSeconds: 7 * 24 * 60 * 60,
        maxAgeFrom: "last-used",
      }),
    ],
  }),
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [localePages, quranApiPages, quranApiReads, mushafFonts, ...defaultCache],
  fallbacks: {
    entries: [
      {
        url: "/offline.html",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();
