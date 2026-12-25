"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { VerifiedSeal } from "./verified-seal";

/**
 * The Verified seal; tapping it explains what verification means in a
 * bottom sheet (docs/05). Escape or Close puts focus back on the seal.
 */
export function SealButton({ className }: { className?: string }) {
  const t = useTranslations("Seal");
  const [open, setOpen] = useState(false);
  const panel = useId();
  const seal = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        seal.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <span className="inline-flex">
      <button
        ref={seal}
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className="grid size-11 place-items-center rounded-full"
      >
        <VerifiedSeal label={t("label")} className={className ?? "size-7"} />
      </button>
      <span
        id={panel}
        hidden={!open}
        role="dialog"
        aria-labelledby={`${panel}-title`}
        className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] rounded-t-sheet border border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-body font-normal text-ink shadow-[0_-8px_24px_rgb(34_24_46/0.16)]"
      >
        <strong id={`${panel}-title`} className="mb-1 block font-display text-h3">
          {t("title")}
        </strong>
        <span className="mb-3 block">{t("body")}</span>
        <button
          ref={close}
          type="button"
          onClick={() => {
            setOpen(false);
            seal.current?.focus();
          }}
          className="min-h-11 font-semibold text-jacaranda"
        >
          {t("close")}
        </button>
      </span>
    </span>
  );
}
