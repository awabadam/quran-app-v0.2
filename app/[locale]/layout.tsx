import "../globals.css";
import type { Metadata, Viewport } from "next";
import ThemeBootScript from "@/components/ThemeBootScript";
import Navbar, { ReadingNavProvider } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Scheherazade_New, Inter, IBM_Plex_Sans_Arabic } from "next/font/google";
import { SettingsProvider } from "@/context/SettingsContext";
import { BookmarkProvider } from "@/context/BookmarkContext";
import { ReadingProgressProvider } from "@/context/ReadingProgressContext";
import { AudioProvider } from "@/context/AudioContext";
import AudioPlayer from "@/components/AudioPlayer";
import AppDirectionProvider from "@/components/AppDirectionProvider";
import LazyChrome from "@/components/LazyChrome";
import OfflinePrecacher from "@/components/OfflinePrecacher";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { setRequestLocale, getTranslations } from "next-intl/server";

const scheherazade = Scheherazade_New({
  subsets: ["latin", "arabic"],
  weight: ["400"],
  variable: "--font-Scheherazade_New",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Interface text in Arabic (labels, buttons): Inter has no Arabic letters, so they fall
// back to this sans rather than whatever the device has. Not preloaded: its faces are
// limited to the Arabic range, so only pages that show Arabic UI text download them.
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500"],
  variable: "--font-ui-arabic",
  display: "swap",
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    title: {
      default: t("title"),
      template: `%s | ${t("siteName")}`,
    },
    description: t("description"),
    keywords: ["Quran", "Holy Quran", "Islamic", "Muslim", "Arabic", "Athkar", "Quran App"],
    authors: [{ name: "Awab Elkhalil", url: "https://awab.design" }],
    creator: "Awab Elkhalil",
    openGraph: {
      type: "website",
      locale: locale === "ar" ? "ar_SA" : locale === "tr" ? "tr_TR" : "en_US",
      url: "https://quran.awab.design",
      siteName: t("siteName"),
      title: t("title"),
      description: t("ogDescription"),
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("ogDescription"),
    },
    robots: {
      index: true,
      follow: true,
    },
    manifest: "/manifest.json",
    icons: {
      icon: "/icon.svg",
      apple: "/icons/apple-touch-icon.png",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: t("siteName"),
    },
    other: {
      "mobile-web-app-capable": "yes",
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#131316",
};

// Applies the saved theme + accent before first paint, so sepia/light readers never see a dark flash.
const themeBootScript = `try{var d=document.documentElement,t=localStorage.getItem("quran-theme"),a=localStorage.getItem("quran-accent");if(t==="dark"||t==="sepia"||t==="light")d.dataset.theme=t;if(a&&a!=="default"){var v=JSON.parse(a);if(typeof v.h==="number"&&typeof v.c==="number"){d.dataset.accent="custom";d.style.setProperty("--accent-h",v.h);d.style.setProperty("--accent-c",Math.min(v.c,0.16));}}}catch(e){}`;

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} data-scroll-behavior="smooth" data-theme="dark" data-accent="default" suppressHydrationWarning className={`${inter.variable} ${plexArabic.variable} ${scheherazade.variable} scrollbar-hide`}>
      <head>
        <ThemeBootScript code={themeBootScript} />
      </head>
      <body
        className={`
          font-english text-ink bg-bg min-h-screen flex flex-col pb-16 md:pb-0
          antialiased
        `}
      >
        <NextIntlClientProvider>
          <AppDirectionProvider dir={dir}>
            <SettingsProvider>
              <ReadingProgressProvider>
              <BookmarkProvider>
              <AudioProvider>
                <ReadingNavProvider>
                  <Navbar />
                  <div className="flex-1">
                    {children}
                  </div>
                  <Footer />
                  <AudioPlayer />
                  <LazyChrome />
                  <OfflinePrecacher locale={locale} />
                </ReadingNavProvider>
              </AudioProvider>
              </BookmarkProvider>
              </ReadingProgressProvider>
            </SettingsProvider>
          </AppDirectionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
