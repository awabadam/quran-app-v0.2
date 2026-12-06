"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, Search } from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import {
  languageLabel,
  resourceLabel,
  useActiveResource,
  useCatalogue,
  type QuranResource,
  type ResourceKind,
} from "@/lib/translationCatalog";
import { cn } from "@/lib/utils";

/*
 * Translation / tafsir picker for the settings popover and sheet. Collapsed it
 * is one row naming the current choice; expanded it shows a search field and
 * the api.quran.com catalogue grouped by language, inline (no nested popover,
 * so it behaves the same inside the desktop popover and the mobile sheet).
 */

interface Group {
  key: string;
  label: string;
  items: QuranResource[];
}

export function ResourcePicker({ kind }: { kind: ResourceKind }) {
  const t = useTranslations("settings");
  const locale = useLocale();
  const { setTranslationId, setTafsirId } = useSettings();
  const active = useActiveResource(kind);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { items, error } = useCatalogue(kind, open);
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const setId = kind === "translations" ? setTranslationId : setTafsirId;
  const title = kind === "translations" ? t("translation") : t("tafsir");

  const groups = useMemo<Group[]>(() => {
    if (!items) return [];
    const q = query.trim().toLocaleLowerCase();
    const byLang = new Map<string, Group>();
    for (const r of items) {
      const langName = languageLabel(r, locale);
      if (
        q &&
        ![r.name, r.author, r.languageName, langName].some((s) => s.toLocaleLowerCase().includes(q))
      )
        continue;
      const key = r.lang ?? r.languageName;
      if (!byLang.has(key)) byLang.set(key, { key, label: langName, items: [] });
      byLang.get(key)!.items.push(r);
    }
    // The reader's own language (then the default translation's) first, the rest A–Z.
    const first = [locale, active.defaultLang];
    const rank = (g: Group) => {
      const i = first.indexOf(g.key);
      return i === -1 ? first.length : i;
    };
    return [...byLang.values()].sort(
      (a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label, locale)
    );
  }, [items, query, locale, active.defaultLang]);

  // Opening: bring the current choice into view; focus search on pointer devices only
  // (on phones that would throw up the keyboard over the sheet).
  useEffect(() => {
    if (!open || !items) return;
    listRef.current
      ?.querySelector<HTMLElement>('[aria-checked="true"]')
      ?.scrollIntoView({ block: "nearest" });
    if (window.matchMedia("(pointer: fine)").matches) searchRef.current?.focus({ preventScroll: true });
  }, [open, items]);

  const choose = (id: number | null) => {
    setId(id === null || id === active.defaultId ? null : id);
    setOpen(false);
    setQuery("");
  };

  const secondary = active.isDefault
    ? t("defaultForLanguage")
    : active.resource
      ? languageLabel(active.resource, locale)
      : "";

  return (
    <div className="space-y-1">
      <span className="block text-[13px] text-ink-2 font-english">{title}</span>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={listId}
        className={cn(
          "w-full flex items-center gap-2 h-9 px-2.5 rounded-lg border text-start transition-[background-color,border-color] duration-150",
          open ? "bg-accent-soft border-accent-line" : "bg-surface border-line hover:border-line-strong"
        )}
      >
        <span className="min-w-0 flex-1 truncate text-[13px] font-english">
          <bdi className="text-ink">{active.label || t("loadingList")}</bdi>
          {secondary && <span className="text-ink-3"> · {secondary}</span>}
        </span>
        <ChevronDown
          className={cn("w-4 h-4 flex-shrink-0 text-ink-3 transition-transform duration-200", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div id={listId} className="rounded-lg border border-line bg-surface overflow-hidden">
          <div className="relative border-b border-line">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-3"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.preventDefault();
                  e.stopPropagation();
                  setQuery("");
                }
              }}
              placeholder={kind === "translations" ? t("searchTranslations") : t("searchTafsirs")}
              aria-label={kind === "translations" ? t("searchTranslations") : t("searchTafsirs")}
              className="w-full h-10 ps-9 pe-3 bg-transparent text-ink placeholder:text-ink-3 font-english text-base md:text-sm focus:outline-none"
            />
          </div>

          <div
            ref={listRef}
            role="radiogroup"
            aria-label={title}
            className="max-h-64 overflow-y-auto overscroll-contain scrollbar-thin p-1"
          >
            {!query && (
              <Option
                checked={active.isDefault}
                primary={t("defaultForLanguage")}
                secondary={active.defaultLabel}
                onSelect={() => choose(null)}
              />
            )}

            {!items ? (
              <p className="px-2.5 py-4 text-[12px] text-ink-3 font-english text-center" aria-live="polite">
                {error ? t("catalogueError") : t("loadingList")}
              </p>
            ) : groups.length === 0 ? (
              <p className="px-2.5 py-4 text-[12px] text-ink-3 font-english text-center">{t("noMatches")}</p>
            ) : (
              groups.map((g) => (
                <div key={g.key} role="group" aria-label={g.label}>
                  <p className="sticky top-0 z-10 bg-surface px-2.5 pt-2.5 pb-1 text-[11px] font-medium text-ink-3 font-english">
                    {g.label}
                  </p>
                  {g.items.map((r) => {
                    const primary = resourceLabel(kind, r);
                    const other = kind === "translations" ? r.name : r.author;
                    return (
                      <Option
                        key={r.id}
                        checked={!active.isDefault && active.id === r.id}
                        primary={primary}
                        secondary={other && other !== primary ? other : undefined}
                        onSelect={() => choose(r.id)}
                      />
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Option({
  checked,
  primary,
  secondary,
  onSelect,
}: {
  checked: boolean;
  primary: string;
  secondary?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        "w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-start transition-colors duration-150",
        checked ? "bg-accent-soft" : "hover:bg-ink/5"
      )}
    >
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[13px] font-english truncate", checked ? "text-ink font-medium" : "text-ink-2")}>
          <bdi>{primary}</bdi>
        </span>
        {secondary && (
          <span className="block text-[11px] text-ink-3 font-english truncate">
            <bdi>{secondary}</bdi>
          </span>
        )}
      </span>
      {checked && <Check className="w-3.5 h-3.5 flex-shrink-0 text-accent" aria-hidden="true" />}
    </button>
  );
}
