"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };

// Chrome offers this once, soon after the page loads, so it is caught here
// (the root layout loads this file) and kept until someone asks for it.
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = (next: InstallEvent | null) => {
  offer = next;
  listeners.forEach((l) => l());
};
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    changed(e as InstallEvent);
  });
  window.addEventListener("appinstalled", () => changed(null));
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function readWay(): "prompt" | "iphone" | "none" {
  if (window.matchMedia("(display-mode: standalone)").matches) return "none";
  if (offer) return "prompt";
  return /iPhone|iPad/.test(navigator.userAgent) ? "iphone" : "none";
}

/** Offers to put Nginyo on the home screen, where the phone allows it. */
export function InstallCard() {
  const t = useTranslations("Install");
  const way = useSyncExternalStore(subscribe, readWay, () => "none" as const);
  const [busy, setBusy] = useState(false);
  if (way === "none") return null;
  return (
    <section
      aria-labelledby="install"
      className="flex flex-col gap-3 rounded-control border border-line bg-surface p-4"
    >
      <h2 id="install" className="flex items-center gap-2 font-semibold">
        <Smartphone aria-hidden="true" className="size-5 text-jacaranda" strokeWidth={1.75} />
        {t("title")}
      </h2>
      <p className="text-small text-ink-muted">{t(way === "iphone" ? "iphone" : "body")}</p>
      {way === "prompt" ? (
        <Button
          size="sm"
          variant="secondary"
          className="self-start"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await offer?.prompt().catch(() => {});
            changed(null); // each offer works once
            setBusy(false);
          }}
        >
          {t("add")}
        </Button>
      ) : null}
    </section>
  );
}
