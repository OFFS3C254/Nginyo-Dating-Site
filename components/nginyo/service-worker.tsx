"use client";

import { SerwistProvider } from "@serwist/next/react";

import "./install"; // catches the browser's offer to install, which comes early

/** Registers /sw.js in production builds only. */
export function ServiceWorker({ children }: { children: React.ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/sw.js"
      disable={process.env.NODE_ENV !== "production"}
      // Reloading when the signal comes back would wipe a half-filled form
      reloadOnOnline={false}
      cacheOnNavigation={false}
    >
      {children}
    </SerwistProvider>
  );
}
