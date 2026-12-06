"use client";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const t = useTranslations('footer');

  const featuredSurahs = [
    { id: 1, name: "Al-Fatihah" },
    { id: 36, name: "Ya-Sin" },
    { id: 55, name: "Ar-Rahman" },
    { id: 67, name: "Al-Mulk" },
    { id: 112, name: "Al-Ikhlas" },
  ];

  return (
    <footer className="relative mt-auto border-t border-line hidden md:block">
      <div className="relative w-full px-4 md:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
          {/* Brand */}
          <div>
            <Link href="/" className="inline-flex items-center gap-2 mb-4 group">
              <span className="w-7 h-7 rounded-md border border-line-strong flex items-center justify-center text-ink-2 font-bold font-english text-xs">
                Q
              </span>
              <span className="text-ink-2 group-hover:text-ink transition-colors font-english font-medium text-sm">{t('appName')}</span>
            </Link>
            <p className="text-ink-3 text-sm font-english leading-relaxed max-w-xs text-pretty">
              {t('tagline')}
            </p>
          </div>

          {/* Featured Surahs */}
          <div>
            <h3 className="text-ink-3 font-english font-medium mb-4 text-xs">
              {t('featured')}
            </h3>
            <ul className="space-y-2">
              {featuredSurahs.map((surah) => (
                <li key={surah.id}>
                  <Link
                    href={`/${surah.id}`}
                    className="group/item inline-flex items-baseline gap-3 text-sm font-english text-ink-2 hover:text-ink transition-colors"
                  >
                    <span className="w-6 shrink-0 text-end text-xs tabular-nums text-ink-3 group-hover/item:text-ink-2 transition-colors">{surah.id}</span>
                    <bdi>{surah.name}</bdi>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Developer */}
          <div>
            <h3 className="text-ink-3 font-english font-medium mb-4 text-xs">
              {t('developer')}
            </h3>
            <Link
              href="https://awab.design"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3"
            >
              <div className="w-8 h-8 rounded-full border border-line-strong
                flex items-center justify-center text-ink-2 font-english font-medium text-xs">
                AE
              </div>
              <div>
                <p className="text-ink-2 font-english text-sm group-hover:text-ink transition-colors">
                  Awab Elkhalil
                </p>
                <p className="text-ink-3 font-english text-xs">awab.design</p>
              </div>
            </Link>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-line pt-6 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-ink-3 text-xs font-english tabular-nums">
            {t('copyright', { year: currentYear })}
          </p>
          <p className="text-ink-3 text-xs font-english">
            {t('dataFrom')}{" "}
            <Link href="https://quran.com" target="_blank" rel="noopener noreferrer"
              className="text-ink-2 hover:text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink-3 transition-colors">
              {t('quranApi')}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
