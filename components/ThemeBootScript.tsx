"use client";

/**
 * Inline script that applies the saved theme + accent before first paint.
 *
 * It must be a plain inline <script> in the server HTML: next/script's
 * beforeInteractive defers inline code to the Next runtime, which flashes the
 * default theme. When React itself creates this element on the client (e.g. the
 * root layout re-mounting on a locale switch) the script would never run anyway,
 * so it renders as an inert data block there, which also avoids React's
 * "Encountered a script tag" warning.
 */
export default function ThemeBootScript({ code }: { code: string }) {
  return (
    <script
      suppressHydrationWarning
      type={typeof window === "undefined" ? undefined : "text/plain"}
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
