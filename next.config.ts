import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { securityHeaders } from "./lib/security-headers";

const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  // The idle badge covers the bottom tab bar on phones. Errors still show.
  devIndicators: false,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // Photos are shrunk in the browser first; this covers phones that can't.
      bodySizeLimit: "5mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.NODE_ENV === "development",
        ),
      },
      {
        // Service worker built by `serwist build` (see serwist.config.mjs)
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
