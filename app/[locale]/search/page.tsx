import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageShell, PageHeader } from "@/components/PageShell";
import SearchView from "@/components/search/SearchView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "search" });
  return {
    title: t("pageTitle"),
    description: t("pageDescription"),
  };
}

/**
 * The query lives in ?q=. The view searches on the client so it can show a
 * skeleton, recover from errors and offline, load more, and offer direct jumps
 * (a verse like 2:255, a surah by name or number) as you type.
 */
export default async function SearchPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations("search");

  return (
    <PageShell size="wide" className="pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16">
      <div className="mx-auto max-w-2xl">
        <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} className="mb-6" />
        <Suspense fallback={<div className="h-12 rounded-xl bg-ink/[0.04]" />}>
          <SearchView />
        </Suspense>
      </div>
    </PageShell>
  );
}
