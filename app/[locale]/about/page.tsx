"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PageShell, PageHeader } from "@/components/PageShell";
import { Card } from "@/components/ui/card";

export default function AboutPage() {
  const t = useTranslations("about");
  return (
    <PageShell size="narrow">
      <PageHeader
        title={t("title")}
        subtitle={t("tagline")}
        className="mb-10 md:mb-12"
      />

      <div className="space-y-10">
        {/* What is it */}
        <section>
          <h2 className="text-xs text-white/45 font-english mb-3">
            {t("whatIsThis")}
          </h2>
          <Card className="p-5">
            <p className="text-white/60 font-english text-sm leading-relaxed">
              {t("whatIsThisText")}
            </p>
          </Card>
        </section>

        {/* Features */}
        <section>
          <h2 className="text-xs text-white/45 font-english mb-3">
            {t("features")}
          </h2>
          <Card className="p-5 space-y-3">
            {([t("feature1"), t("feature2"), t("feature3"), t("feature4"), t("feature5")] as string[]).map((feature, i) => (
              <div key={i} className="flex items-start gap-3 text-white/60 font-english text-sm">
                <span className="w-1 h-1 rounded-full bg-white/30 mt-2 flex-shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </Card>
        </section>

        {/* Developer */}
        <section>
          <h2 className="text-xs text-white/45 font-english mb-3">
            {t("madeBy")}
          </h2>
          <Link
            href="https://awab.design"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-4 p-4 rounded-2xl
              bg-white/[0.02] border border-white/[0.06]
              hover:bg-white/[0.04] transition-colors"
          >
            <div className="w-11 h-11 rounded-xl border border-white/15
              flex items-center justify-center text-sm font-medium text-white/70 font-english flex-shrink-0">
              AE
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-medium font-english text-white mb-0.5">
                Awab Elkhalil
              </h3>
              <p className="text-white/40 font-english text-xs">
                {t("role")}
              </p>
            </div>
            <svg className="w-4 h-4 text-white/30 group-hover:text-white/70 transition-colors flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </Link>
        </section>

        {/* What's New */}
        <section>
          <h2 className="text-xs text-white/45 font-english mb-3">
            {t("whatsNew")}
          </h2>
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[11px] font-english text-white/55 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-full">
                {t("version")}
              </span>
              <span className="text-[11px] text-white/35 font-english">{t("versionDate")}</span>
            </div>
            <ul className="space-y-2">
              {([t("update1"), t("update2"), t("update3"), t("update4"), t("update5"), t("update6")] as string[]).map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-white/60 font-english text-sm">
                  <span className="w-1 h-1 rounded-full bg-white/30 mt-2 flex-shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        {/* Credits */}
        <section>
          <h2 className="text-xs text-white/45 font-english mb-3">
            {t("credits")}
          </h2>
          <Card className="p-5 space-y-2 text-white/45 font-english text-sm">
            <p>
              {t("quranData")}{" "}
              <Link href="https://quran.com" target="_blank" rel="noopener noreferrer"
                className="text-white/70 hover:text-white transition-colors">
                {t("quranApi")}
              </Link>
            </p>
            <p>
              {t("athkarSource")} <span className="text-white/70">{t("hisnAlMuslim")}</span>
            </p>
          </Card>
        </section>
      </div>
    </PageShell>
  );
}
