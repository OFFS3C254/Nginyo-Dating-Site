"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button, buttonVariants } from "@/components/ui/button";
import { reportBrowserError } from "@/lib/monitoring/browser";

/** Shown instead of a page that broke. */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  const t = useTranslations("Errors");
  useEffect(() => reportBrowserError(error), [error]);
  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center gap-4 px-4 py-12">
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <p className="text-ink-muted">{t("body")}</p>
      <Button onClick={() => window.location.reload()}>{t("retry")}</Button>
      <Link href="/" className={buttonVariants({ variant: "ghost" })}>
        {t("home")}
      </Link>
    </main>
  );
}
