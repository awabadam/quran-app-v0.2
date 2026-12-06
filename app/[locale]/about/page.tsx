"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PageShell, PageHeader } from "@/components/PageShell";

function Bullet() {
  return <span aria-hidden="true" className="size-1 rounded-full bg-ink-4 mt-[0.6em] flex-shrink-0" />;
}

export default function AboutPage() {
  const t = useTranslations("about");
  const h2 = "text-base font-english font-medium text-ink text-balance mb-3";
  const body = "text-ink-2 font-english text-[15px] leading-relaxed text-pretty";

  return (
    <PageShell size="wide">
      <div className="mx-auto max-w-2xl">
        <PageHeader title={t("title")} className="mb-4" />
        <p className="text-ink-2 font-english text-base md:text-lg leading-relaxed text-pretty mb-12">
          {t("tagline")}
        </p>

        <div className="divide-y divide-line [&>section]:py-8 [&>section:first-child]:pt-0">
          <section>
            <h2 className={h2}>{t("whatIsThis")}</h2>
            <p className={body}>{t("whatIsThisText")}</p>
          </section>

          <section>
            <h2 className={h2}>{t("features")}</h2>
            <ul className="space-y-2">
              {([t("feature1"), t("feature2"), t("feature3"), t("feature4"), t("feature5")] as string[]).map((feature, i) => (
                <li key={i} className={`flex items-start gap-3 ${body}`}>
                  <Bullet />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className={h2}>
              {t("whatsNew")}{" "}
              <span className="ms-1 text-[13px] font-normal text-ink-3 tabular-nums">
                <bdi>{t("version")}</bdi> · {t("versionDate")}
              </span>
            </h2>
            <ul className="space-y-2">
              {([t("update1"), t("update2"), t("update3"), t("update4"), t("update5"), t("update6")] as string[]).map((item, i) => (
                <li key={i} className={`flex items-start gap-3 ${body}`}>
                  <Bullet />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className={h2}>{t("madeBy")}</h2>
            <Link
              href="https://awab.design"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 p-4 rounded-xl border border-line bg-surface
                hover:bg-surface-2 hover:border-line-strong transition-colors"
            >
              <div
                aria-hidden="true"
                className="size-11 rounded-lg border border-line-strong flex items-center justify-center
                  text-sm font-medium text-ink-2 font-english flex-shrink-0"
              >
                AE
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium font-english text-ink mb-0.5">
                  <bdi>Awab Elkhalil</bdi>
                </p>
                <p className="text-ink-3 font-english text-[13px]">{t("role")}</p>
              </div>
              <svg className="w-4 h-4 text-ink-3 group-hover:text-ink transition-colors flex-shrink-0 rtl:-scale-x-100" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </Link>
          </section>

          <section className={`space-y-1.5 ${body}`}>
            <h2 className={h2}>{t("credits")}</h2>
            <p>
              {t("quranData")}{" "}
              <Link
                href="https://quran.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent transition-colors"
              >
                <bdi>{t("quranApi")}</bdi>
              </Link>
            </p>
            <p>
              {t("athkarSource")} <span className="text-ink">{t("hisnAlMuslim")}</span>
            </p>
          </section>
        </div>
      </div>
    </PageShell>
  );
}
