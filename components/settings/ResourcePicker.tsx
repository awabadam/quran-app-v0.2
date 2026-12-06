"use client";

import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronLeft, ChevronRight, Search } from "lucide-react";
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
 * Translation / tafsir picker for the settings panels, as a drill-in: a
 * ResourceRow names the current choice; tapping it swaps the panel's content
 * for a ResourceList (search + the api.quran.com catalogue grouped by
 * language) in a bounded, internally scrolling box, so the panel itself never
 * scrolls and no nested popover is needed (same in the popover and the sheet).
 */

interface Group {
  key: string;
  label: string;
  items: QuranResource[];
}

/** One settings row: label at the start, the current choice + chevron at the end. */
export const ResourceRow = forwardRef<HTMLButtonElement, { kind: ResourceKind; onOpen: () => void }>(
  function ResourceRow({ kind, onOpen }, ref) {
    const t = useTranslations("settings");
    const active = useActiveResource(kind);
    const title = kind === "translations" ? t("translation") : t("tafsir");
    return (
      <button
        ref={ref}
        type="button"
        onClick={onOpen}
        aria-haspopup="true"
        className="w-full flex items-center gap-3 min-h-9 -mx-2 px-2 rounded-lg text-start hover:bg-ink/[0.04] transition-[background-color] duration-150"
        style={{ width: "calc(100% + 1rem)" }}
      >
        <span className="text-[13px] text-ink-2 font-english shrink-0">{title}</span>
        <span className="min-w-0 flex-1 truncate text-end text-[13px] text-ink-3 font-english">
          <bdi>{active.label || t("loadingList")}</bdi>
        </span>
        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-ink-3 rtl:rotate-180" aria-hidden="true" />
      </button>
    );
  }
);

/** Back-arrow header for a drill-in view. */
export function DrillHeader({
  title,
  onBack,
  autoFocus = false,
}: {
  title: string;
  onBack: () => void;
  autoFocus?: boolean;
}) {
  const t = useTranslations("settings");
  return (
    <div className="flex items-center gap-1 min-h-9 -ms-2 mb-1">
      <button
        type="button"
        onClick={onBack}
        autoFocus={autoFocus}
        aria-label={t("back")}
        title={t("back")}
        className="size-8 inline-flex items-center justify-center rounded-lg text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
      >
        <ChevronLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
      </button>
      <span className="text-[13px] font-medium text-ink font-english">{title}</span>
    </div>
  );
}

/**
 * The full catalogue for one kind, with search. Choosing an item saves it and
 * calls onDone. listClassName bounds the scrolling list's height.
 */
export function ResourceList({
  kind,
  onDone,
  listClassName,
}: {
  kind: ResourceKind;
  onDone: () => void;
  listClassName?: string;
}) {
  const t = useTranslations("settings");
  const locale = useLocale();
  const { setTranslationId, setTafsirId } = useSettings();
  const active = useActiveResource(kind);
  const [query, setQuery] = useState("");
  const { items, error } = useCatalogue(kind, true);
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
    if (!items) return;
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (list && current) list.scrollTop = current.offsetTop - list.clientHeight / 3;
    if (window.matchMedia("(pointer: fine)").matches) searchRef.current?.focus({ preventScroll: true });
  }, [items]);

  const choose = (id: number | null) => {
    setId(id === null || id === active.defaultId ? null : id);
    onDone();
  };

  return (
    <div>
      <div className="relative mb-1">
        <Search
          className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-3"
          aria-hidden="true"
        />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={kind === "translations" ? t("searchTranslations") : t("searchTafsirs")}
          aria-label={kind === "translations" ? t("searchTranslations") : t("searchTafsirs")}
          className="w-full h-9 ps-8 pe-3 rounded-lg bg-ink/[0.04] text-ink placeholder:text-ink-3 font-english text-base md:text-[13px] focus:outline-none focus-visible:bg-ink/[0.06]"
        />
      </div>

      <div
        ref={listRef}
        role="radiogroup"
        aria-label={title}
        className={cn("relative overflow-y-auto overscroll-contain scrollbar-thin -mx-1 px-1", listClassName)}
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
              <p className="sticky top-0 z-10 bg-surface px-2 pt-2.5 pb-1 text-[11px] text-ink-3 font-english">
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
        "w-full flex items-center gap-2 px-2 py-1.5 min-h-9 rounded-lg text-start transition-colors duration-150",
        checked ? "bg-accent-soft" : "hover:bg-ink/[0.04]"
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
