"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { reportBrowserError } from "@/lib/monitoring/browser";
import messages from "@/messages/en.json";

import "./globals.css";

/** The last resort, when even the layout broke: no translations or fonts to rely on. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const t = messages.Errors;
  useEffect(() => reportBrowserError(error), [error]);
  return (
    <html lang="en-KE">
      <body className="bg-paper text-body text-ink">
        <main className="mx-auto flex max-w-[480px] flex-col gap-4 px-4 py-12">
          <title>{`${t.title} | Nginyo`}</title>
          <h1 className="text-h1 font-bold">{t.title}</h1>
          <p className="text-ink-muted">{t.body}</p>
          <Button onClick={() => window.location.reload()}>{t.retry}</Button>
        </main>
      </body>
    </html>
  );
}
