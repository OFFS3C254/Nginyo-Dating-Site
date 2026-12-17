"use client";

import { SerwistProvider } from "@serwist/next/react";

/** Registers /sw.js in production builds only. */
export function ServiceWorker({ children }: { children: React.ReactNode }) {
  return (
    <SerwistProvider swUrl="/sw.js" disable={process.env.NODE_ENV !== "production"}>
      {children}
    </SerwistProvider>
  );
}
