"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Sheet } from "./sheet";
import { VerifiedSeal } from "./verified-seal";

/** The Verified seal; tapping it explains what verification means (docs/05). */
export function SealButton({ className }: { className?: string }) {
  const t = useTranslations("Seal");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="grid size-11 shrink-0 place-items-center rounded-full"
      >
        <VerifiedSeal label={t("label")} className={className ?? "size-7"} />
      </button>
      {open ? (
        <Sheet title={t("title")} onClose={() => setOpen(false)}>
          <p>{t("body")}</p>
        </Sheet>
      ) : null}
    </>
  );
}
