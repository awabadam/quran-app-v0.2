"use client";

import { useEffect } from "react";
import { Link } from "@/i18n/navigation";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <main className="min-h-screen flex items-center justify-center px-4 pt-16">
      <div className="max-w-md w-full text-center p-8 rounded-2xl bg-surface border border-line">
        <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
          <svg
            aria-hidden="true"
            className="w-6 h-6 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
            />
          </svg>
        </div>
        <h1 className="text-lg font-semibold text-ink font-english mb-2 text-balance">
          Something went wrong
        </h1>
        <p className="text-sm text-ink-3 font-english mb-6 text-pretty">
          We couldn&apos;t load this page right now. Please try again.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => reset()}
            className="h-10 px-5 inline-flex items-center rounded-lg bg-accent text-on-accent font-medium text-sm font-english hover:brightness-110 transition-[filter] duration-150"
          >
            Try again
          </button>
          <Link
            href="/"
            className="h-10 px-5 inline-flex items-center rounded-lg bg-surface border border-line text-ink-2 hover:text-ink hover:bg-surface-2 hover:border-line-strong text-sm font-english transition-colors duration-150"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
