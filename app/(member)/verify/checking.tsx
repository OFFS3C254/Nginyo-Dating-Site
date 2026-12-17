"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";

import { PageHeadingClient } from "./page-heading-client";
import { checkSelfie } from "./actions";

/** Asks the server for the result every few seconds, then more slowly. */
export function Checking() {
  const t = useTranslations("Selfie");
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.now();
    const poll = async () => {
      if (stopped) return;
      const { done } = await checkSelfie().catch(() => ({ done: false }));
      if (done || stopped) return;
      const elapsed = Date.now() - started;
      if (elapsed > 90_000) setSlow(true);
      if (elapsed < 10 * 60_000) timer = setTimeout(poll, elapsed > 90_000 ? 15_000 : 4_000);
    };
    timer = setTimeout(poll, 2_000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <LoaderCircle
        aria-hidden="true"
        className="size-12 animate-spin text-jacaranda motion-reduce:animate-none"
      />
      <PageHeadingClient title={t("checking.title")} intro={t("checking.body")} />
      <p role="status" className="text-ink-muted">
        {slow ? t("checking.slow") : null}
      </p>
      <Link
        href="/discover"
        className="min-h-11 font-semibold text-jacaranda underline-offset-4 hover:underline"
      >
        {t("notNow")}
      </Link>
    </div>
  );
}
