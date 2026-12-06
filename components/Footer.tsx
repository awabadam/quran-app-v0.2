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
    <footer className="relative mt-auto border-t border-white/[0.06] hidden md:block">
      <div className="relative w-full px-4 md:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
          {/* Brand */}
          <div>
            <Link href="/" className="inline-flex items-center gap-2 mb-4 group">
              <div className="w-7 h-7 rounded-md border border-white/15 flex items-center justify-center">
                <span className="text-white/80 font-bold font-english text-xs">Q</span>
              </div>
              <span className="text-white/70 font-english font-medium text-sm">{t('appName')}</span>
            </Link>
            <p className="text-white/40 text-sm font-english leading-relaxed max-w-xs">
              {t('tagline')}
            </p>
          </div>

          {/* Featured Surahs */}
          <div>
            <h3 className="text-white/45 font-english mb-4 text-xs">
              {t('featured')}
            </h3>
            <ul className="space-y-2">
              {featuredSurahs.map((surah) => (
                <li key={surah.id}>
                  <Link
                    href={`/${surah.id}`}
                    className="text-white/45 hover:text-white/80 transition-colors text-sm font-english flex items-center gap-2"
                  >
                    <span className="text-white/30 w-4 text-right text-xs tabular-nums">{surah.id}</span>
                    {surah.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Developer */}
          <div>
            <h3 className="text-white/45 font-english mb-4 text-xs">
              {t('developer')}
            </h3>
            <Link
              href="https://awab.design"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3"
            >
              <div className="w-8 h-8 rounded-full border border-white/15
                flex items-center justify-center text-white/70 font-english font-medium text-xs">
                AE
              </div>
              <div>
                <p className="text-white/70 font-english text-sm group-hover:text-white transition-colors">
                  Awab Elkhalil
                </p>
                <p className="text-white/35 font-english text-xs">awab.design</p>
              </div>
            </Link>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-white/[0.04] pt-6 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-white/35 text-xs font-english">
            {t('copyright', { year: currentYear })}
          </p>
          <p className="text-white/35 text-xs font-english">
            {t('dataFrom')}{" "}
            <Link href="https://quran.com" target="_blank" rel="noopener noreferrer"
              className="text-white/55 hover:text-white transition-colors">
              {t('quranApi')}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
