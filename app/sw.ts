/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

import { readPush } from "@/lib/push/worker";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Precaches only styles, fonts and the offline page, which is shown when a page can't be reached.
// Pages, RSC payloads and API responses are never cached on the device,
// because member screens hold private data and phones are often shared.
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    { matcher: ({ request }) => request.mode === "navigate", handler: new NetworkOnly() },
  ],
  fallbacks: {
    entries: [{ url: "/offline", matcher: ({ request }) => request.mode === "navigate" }],
  },
});

serwist.addEventListeners();

const openPages = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });

self.addEventListener("push", (event) => {
  const push = readPush(event.data?.text());
  if (!push) return;
  event.waitUntil(
    openPages().then((pages) => {
      // That chat is on screen already
      if (pages.some((p) => p.focused && new URL(p.url).pathname === push.url)) return;
      return self.registration.showNotification(push.title, {
        body: push.body,
        tag: push.tag,
        icon: "/icons/icon-192.png",
        data: push.url,
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(String(event.notification.data), self.location.origin).href;
  event.waitUntil(
    openPages().then(async (pages) => {
      const page = pages.at(0);
      if (!page) return void (await self.clients.openWindow(url));
      await page.focus();
      // Fails for a page this worker doesn't control yet
      await page.navigate(url).catch(() => self.clients.openWindow(url));
    }),
  );
});
