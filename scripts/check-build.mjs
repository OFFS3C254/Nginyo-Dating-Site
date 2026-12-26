// Checks the production build on this computer (run pnpm build first):
//   pnpm check:build                       security headers, offline page, speed
//   pnpm check:build http://localhost:3000/auth/test?token=...
//                                          also member pages, logged in with a
//                                          link from pnpm login:test (pnpm dev running)
// Speed is measured as a budget Android on slow 4G: a processor 4 times slower
// than this one, 1.6 Mbit/s and 150 ms delay. Middle of 3 first visits.
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const PORT = 3100;
const site = `http://localhost:${PORT}`;
const LIMIT = 2500; // docs/03: main content in under 2.5 seconds
let failed = 0;
const check = (ok, what) => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
  { stdio: "ignore" },
);
const browser = await chromium.launch();
const phone = {
  viewport: { width: 360, height: 800 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
};

async function firstVisit(path, storageState) {
  const context = await browser.newContext({ ...phone, storageState, serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (0.75 * 1024 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  let bytes = 0;
  cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
  await page.goto(site + path, { waitUntil: "networkidle" });
  const landed = new URL(page.url()).pathname;
  const lcp = await page.evaluate(
    () =>
      new Promise((resolve) => {
        new PerformanceObserver((list) => resolve(list.getEntries().at(-1).startTime)).observe({
          type: "largest-contentful-paint",
          buffered: true,
        });
      }),
  );
  await context.close();
  return { lcp, bytes, landed };
}

try {
  let up = false;
  for (let i = 0; i < 40 && !up; i++) {
    up = await fetch(site).then(
      (r) => r.ok,
      () => new Promise((resolve) => setTimeout(() => resolve(false), 250)),
    );
  }
  if (!up) throw new Error("The production build didn't start. Run pnpm build first.");

  const home = await fetch(site);
  const csp = home.headers.get("content-security-policy") ?? "";
  check(csp.includes("frame-ancestors 'none'") && !csp.includes("unsafe-eval"), "content policy");
  check(home.headers.get("strict-transport-security"), "https only");
  check((await fetch(`${site}/api/health`)).status === 200, "health check");
  const test = await fetch(`${site}/auth/test?token=x`, { redirect: "manual" });
  check(test.status === 404, "the test login isn't there");
  check((await fetch(`${site}/api/cron/premium`)).status === 401, "jobs need their secret");

  const context = await browser.newContext(phone);
  const page = await context.newPage();
  const refused = [];
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && refused.push(m.text()));
  await page.goto(site);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto(`${site}/help`);
  check(await page.getByRole("heading", { name: "You're offline" }).isVisible(), "offline page");
  await context.setOffline(false);
  await page.waitForTimeout(500);
  check(
    await page.getByRole("link", { name: "Try again" }).isVisible(),
    "no reload by itself when the signal returns",
  );
  await page.getByRole("link", { name: "Try again" }).click();
  await page.getByRole("heading", { level: 1, name: "Help" }).waitFor({ timeout: 5000 });
  check(refused.length === 0, `nothing refused by the content policy ${refused[0] ?? ""}`);
  await context.close();

  const pages = [["/"], ["/signup"], ["/help"]];
  if (process.argv[2]) {
    const login = await browser.newContext(phone);
    const tab = await login.newPage();
    await tab.goto(process.argv[2]);
    const state = await login.storageState(); // cookies cover every port on localhost
    await login.close();
    for (const path of ["/discover", "/chats", "/profile", "/premium"]) pages.push([path, state]);
  }
  for (const [path, state] of pages) {
    const visits = [];
    for (let i = 0; i < 3; i++) visits.push(await firstVisit(path, state));
    const { lcp, bytes, landed } = visits.sort((a, b) => a.lcp - b.lcp)[1];
    const size = `${Math.round(bytes / 1024)} KB`;
    check(landed === path && lcp < LIMIT, `${path} ${(lcp / 1000).toFixed(2)} s, ${size}`);
  }
} finally {
  await browser.close();
  server.kill();
}
if (failed) console.error(`${failed} failed`);
process.exit(failed ? 1 : 0);
