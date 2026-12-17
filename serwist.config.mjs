// @ts-check
// Serwist "configurator mode": works with Turbopack. `pnpm build` runs
// `next build` and then `serwist build`, which writes public/sw.js.
import { serwist } from "@serwist/next/config";

export default serwist({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  precachePrerendered: false,
});
