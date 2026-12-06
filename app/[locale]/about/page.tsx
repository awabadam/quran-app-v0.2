"use client";
import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { PageShell, PageHeader } from "@/components/PageShell";

const FEATURES = ["feature1", "feature2", "feature3", "feature4", "feature5", "feature6", "feature7"] as const;
const UPDATES = ["update1", "update2", "update3", "update4", "update5", "update6", "update7"] as const;

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-ink-2 font-english text-[15px] leading-relaxed text-pretty">
          <span aria-hidden="true" className="size-1 rounded-full bg-ink-4 mt-[0.7em] shrink-0" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

const external = "text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent transition-colors";

export default function AboutPage() {
  const t = useTranslations("about");
  const h2 = "text-[13px] font-english text-ink-3 mb-4";
  const body = "text-ink-2 font-english text-[15px] leading-relaxed text-pretty";

  return (
    <PageShell size="wide" className="pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16">
      <div className="mx-auto max-w-2xl">
        <PageHeader title={t("title")} className="mb-4" />
        <p className="text-ink font-english text-lg md:text-xl leading-relaxed text-pretty mb-14 max-w-xl">
          {t("tagline")}
        </p>

        <div className="space-y-12">
          <section>
            <h2 className={h2}>{t("whatIsThis")}</h2>
            <p className={body}>{t("whatIsThisText")}</p>
          </section>

          <section>
            <h2 className={h2}>{t("features")}</h2>
            <List items={FEATURES.map((k) => t(k))} />
          </section>

          <section>
            <h2 className={h2}>
              {t("whatsNew")}
              <span aria-hidden="true" className="mx-2 text-ink-4">·</span>
              <span className="tabular-nums">{t("versionDate")}</span>
            </h2>
            <List items={UPDATES.map((k) => t(k))} />
          </section>

          <section>
            <h2 className={h2}>{t("madeBy")}</h2>
            <a
              href="https://awab.design"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-3 -mx-3 px-3 py-2 rounded-xl hover:bg-ink/[0.04] transition-colors"
            >
              <span className="flex flex-col">
                <bdi className="text-[15px] font-english font-medium text-ink">Awab Elkhalil</bdi>
                <span className="text-[13px] font-english text-ink-3">{t("role")}</span>
              </span>
              <ArrowUpRight
                className="size-4 text-ink-3 group-hover:text-ink transition-colors rtl:-scale-x-100"
                aria-hidden="true"
              />
            </a>
          </section>

          <section className={`space-y-1.5 ${body}`}>
            <h2 className={h2}>{t("credits")}</h2>
            <p>
              {t("quranData")}{" "}
              <a href="https://quran.com" target="_blank" rel="noopener noreferrer" className={external}>
                <bdi>{t("quranApi")}</bdi>
              </a>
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
