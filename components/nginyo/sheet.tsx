"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";

/**
 * Bottom sheet (docs/05): surface, 20 px top corners, drag handle look.
 * A native modal dialog, so the browser keeps focus inside, closes it with
 * Escape and puts focus back where it was. Rendered only while open.
 */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("Sheet");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, so it closes before it leaves the page: that is what puts
  // focus back on the button that opened it.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
    // Also runs when the page is hidden by navigation, so it never stays on top.
    return () => element?.close();
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose(); // the backdrop
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[90dvh] w-full max-w-[480px] animate-in overflow-y-auto rounded-t-sheet bg-surface text-body font-normal text-ink shadow-sheet duration-200 slide-in-from-bottom backdrop:bg-[rgb(34_24_46/0.5)]"
    >
      <div className="flex flex-col gap-4 px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <span aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-line" />
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="font-display text-h3 font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="grid size-11 shrink-0 place-items-center rounded-control text-ink-muted hover:bg-jacaranda-mist"
          >
            <X aria-hidden="true" className="size-6" strokeWidth={1.75} />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
