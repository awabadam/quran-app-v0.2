"use client";
import { useState } from "react";
import { useInstallPWA } from "@/hooks/useInstallPWA";
import { useTranslations } from "next-intl";

export default function InstallPWA() {
  const { installState, install } = useInstallPWA();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const t = useTranslations("install");

  // Don't render if already installed or no install option
  if (installState === "installed" || installState === "idle") return null;

  // iOS — show share sheet instructions
  if (installState === "ios") {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg
            bg-accent-soft hover:bg-accent/20
            border border-accent-line
            text-accent
            transition-colors duration-150"
        >
          <DownloadIcon />
          <span className="hidden sm:inline text-xs font-english">
            {t("install")}
          </span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              className="w-full sm:max-w-sm mx-auto bg-surface border border-line shadow-pop
                rounded-t-2xl sm:rounded-2xl p-6 space-y-4 safe-area-bottom"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 id="ios-install-title" className="text-ink font-english font-medium text-balance">
                  {t("iosTitle")}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="-me-1.5 w-8 h-8 rounded-lg flex items-center justify-center text-ink-3 hover:text-ink hover:bg-ink/5 transition-colors duration-150"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.5}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              <ol className="space-y-3 text-sm text-ink-2 font-english">
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-soft border border-accent-line flex items-center justify-center text-accent text-xs font-medium tabular-nums">
                    1
                  </span>
                  <span>
                    {t("iosStep1")}{" "}
                    <ShareIcon className="inline w-4 h-4 text-accent -mt-0.5" />
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-soft border border-accent-line flex items-center justify-center text-accent text-xs font-medium tabular-nums">
                    2
                  </span>
                  <span>{t("iosStep2")}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-accent-soft border border-accent-line flex items-center justify-center text-accent text-xs font-medium tabular-nums">
                    3
                  </span>
                  <span>{t("iosStep3")}</span>
                </li>
              </ol>
            </div>
          </div>
        )}
      </>
    );
  }

  // Android / Desktop — trigger native install prompt
  return (
    <button
      onClick={install}
      type="button"
      className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg
        bg-accent-soft hover:bg-accent/20
        border border-accent-line
        text-accent
        transition-colors duration-150"
    >
      <DownloadIcon />
      <span className="hidden sm:inline text-xs font-english">
        {t("install")}
      </span>
    </button>
  );
}

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      className="w-3.5 h-3.5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0 0l-4-4m4 4l4-4"
      />
    </svg>
  );
}

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 8.25H7.5a2.25 2.25 0 00-2.25 2.25v9a2.25 2.25 0 002.25 2.25h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25H15M12 15V2.25m0 0l3 3m-3-3l-3 3"
      />
    </svg>
  );
}
