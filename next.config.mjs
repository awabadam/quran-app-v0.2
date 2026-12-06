import createNextIntlPlugin from "next-intl/plugin";
import withSerwistInit from "@serwist/next";

const withNextIntl = createNextIntlPlugin();

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // Cache pages as they are visited via next/link, matching the previous setup.
  cacheOnNavigation: true,
  // The service worker is only built for production; dev runs on Turbopack.
  disable: process.env.NODE_ENV !== "production",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {},
  allowedDevOrigins: ["192.168.1.204"],
  // Settings used to be a page; they now live on the audio player and header.
  // Redirects run before the proxy, so send old links straight home.
  async redirects() {
    return [
      { source: "/:locale(en|ar|tr)/settings", destination: "/:locale", permanent: true },
      { source: "/settings", destination: "/", permanent: true },
      // The by-page reader was removed; the surah reader covers it.
      { source: "/:locale(en|ar|tr)/bypage/:path*", destination: "/:locale", permanent: true },
      { source: "/bypage/:path*", destination: "/", permanent: true },
    ];
  },
};

export default withSerwist(withNextIntl(nextConfig));
