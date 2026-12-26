// @ts-check
// Serwist "configurator mode": works with Turbopack. `pnpm build` runs
// `next build` and then `serwist build`, which writes public/sw.js.
import { serwist } from "@serwist/next/config";

export default serwist({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  precachePrerendered: false,
  // Only what the offline page needs: members pay for every megabyte
  globPatterns: [".next/static/**/*.{css,woff2}"],
  // A new build's offline page asks for that build's files
  additionalPrecacheEntries: [{ url: "/offline", revision: crypto.randomUUID() }],
});
