"use client";
import { useState, useRef, useEffect } from "react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";

const locales = [
  { code: "en", label: "English", short: "EN" },
  { code: "ar", label: "عربي", short: "عربي" },
  { code: "tr", label: "Türkçe", short: "TR" },
] as const;

export default function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const current = locales.find((l) => l.code === locale) ?? locales[0];

  function handleSwitch(targetLocale: string) {
    setOpen(false);
    if (targetLocale !== locale) {
      router.replace(pathname, { locale: targetLocale });
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Switch language"
        aria-expanded={open}
        className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg
          bg-surface hover:bg-surface-2
          border border-line hover:border-line-strong
          text-ink-3 hover:text-ink
          transition-colors duration-150 text-xs font-english"
      >
        <svg
          className="w-3.5 h-3.5 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.75}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253M3 12c0 .778.099 1.533.284 2.253"
          />
        </svg>
        <span lang={current.code}>{current.short}</span>
        <svg
          className={`w-3 h-3 shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div
          className="absolute end-0 top-full mt-1.5 z-50 min-w-[8rem] p-1
            bg-surface border border-line rounded-xl shadow-pop"
        >
          {locales.map((l) => {
            const active = l.code === locale;
            return (
              <button
                key={l.code}
                type="button"
                aria-current={active ? "true" : undefined}
                lang={l.code}
                onClick={() => handleSwitch(l.code)}
                className={`w-full px-2.5 py-1.5 rounded-lg text-start text-[13px] transition-colors duration-150 ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink-2 hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {l.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
