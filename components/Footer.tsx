"use client";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

/** One quiet line: name and blurb, developer, data credit. Desktop only (phones have the tab bar). */
export default function Footer() {
  const t = useTranslations("footer");
  const linkClass =
    "rounded-sm text-ink-2 underline decoration-ink/20 underline-offset-[3px] transition-colors duration-150 hover:text-ink hover:decoration-ink/50";

  return (
    <footer className="mt-auto hidden md:block">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 px-6 pb-8 pt-12 text-xs text-ink-3 font-english">
        <p className="min-w-0 text-pretty">
          <Link href="/" className="text-ink-2 transition-colors duration-150 hover:text-ink">
            {t("appName")}
          </Link>
          <span className="mx-2 text-ink-4" aria-hidden="true">·</span>
          {t("tagline")}
        </p>
        <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <span>
            {t("builtBy")}{" "}
            <a href="https://awab.design" target="_blank" rel="noopener noreferrer" className={linkClass}>
              awab.design
            </a>
          </span>
          <span>
            {t("dataFrom")}{" "}
            <a href="https://quran.com" target="_blank" rel="noopener noreferrer" className={linkClass}>
              {t("quranApi")}
            </a>
          </span>
        </p>
      </div>
    </footer>
  );
}
