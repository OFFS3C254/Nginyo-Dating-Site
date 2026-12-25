"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";
import { removePushDevice, savePushDevice } from "@/lib/push/actions";
import { FormAlert } from "./form";

/**
 * "install": iPhones only allow notifications once the app is on the home
 * screen. "unavailable": the browser can't, or push isn't set up here.
 */
type PushState = "checking" | "unavailable" | "install" | "denied" | "off" | "on";

async function readState(publicKey: string | null): Promise<PushState> {
  if (!publicKey) return "unavailable";
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return /iPhone|iPad/.test(navigator.userAgent) ? "install" : "unavailable";
  }
  // Not .ready: that waits for ever where there is no service worker (pnpm dev)
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return "unavailable";
  if (Notification.permission === "denied") return "denied";
  return (await registration.pushManager.getSubscription()) ? "on" : "off";
}

async function turnOn(publicKey: string): Promise<PushState | "failed"> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return "unavailable";
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: publicKey,
  });
  const { endpoint, keys } = subscription.toJSON();
  const saved = await savePushDevice({
    endpoint: endpoint ?? "",
    p256dh: keys?.p256dh ?? "",
    auth: keys?.auth ?? "",
  });
  if (saved.ok) return "on";
  await subscription.unsubscribe();
  return "failed";
}

/** Stops notifications on this phone. Safe to call when there are none. */
export async function stopPushHere(): Promise<string | null> {
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return null;
  await subscription.unsubscribe();
  return subscription.endpoint;
}

function usePush(publicKey: string | null) {
  const t = useTranslations("Push");
  const [state, setState] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let current = true;
    readState(publicKey).then(
      (next) => current && setState(next),
      () => current && setState("unavailable"),
    );
    return () => {
      current = false;
    };
  }, [publicKey]);

  async function change(run: () => Promise<PushState | "failed">) {
    setBusy(true);
    setError(undefined);
    const next = await run().catch(() => "failed" as const);
    if (next === "failed") setError(t("failed"));
    else setState(next);
    setBusy(false);
  }

  return {
    state,
    busy,
    error,
    on: () => change(() => turnOn(publicKey!)),
    off: () =>
      change(async () => {
        const endpoint = await stopPushHere();
        if (endpoint) await removePushDevice(endpoint);
        return "off";
      }),
  };
}

/** The switch in Settings. */
export function PushSetting({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("Push");
  const { state, busy, error, on, off } = usePush(publicKey);
  const problem = state === "unavailable" || state === "install" || state === "denied";

  return (
    <div className="flex flex-col gap-2 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span id="push-label" className="font-semibold">
            {t("label")}
          </span>
          <span id="push-hint" className="text-small text-ink-muted">
            {problem ? t(state) : t("hint")}
          </span>
        </div>
        {state === "on" || state === "off" ? (
          <button
            type="button"
            role="switch"
            aria-checked={state === "on"}
            aria-labelledby="push-label"
            aria-describedby="push-hint"
            aria-busy={busy || undefined}
            onClick={state === "on" ? off : on}
            className="group grid h-11 shrink-0 place-items-center"
          >
            <span className="flex h-7 w-12 items-center rounded-full bg-line p-1 transition-colors group-aria-checked:bg-jacaranda motion-reduce:transition-none">
              <span className="size-5 rounded-full bg-surface transition-transform group-aria-checked:translate-x-5 motion-reduce:transition-none" />
            </span>
          </button>
        ) : null}
      </div>
      <FormAlert>{error}</FormAlert>
    </div>
  );
}

const DISMISSED = "nginyo:push-prompt";
const noChange = () => () => {};
function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED) !== null;
  } catch {
    return true;
  }
}

/** Offered in Chats once there is a match, and never again after "Not now". */
export function PushPrompt({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("Push");
  const { state, busy, error, on } = usePush(publicKey);
  const before = useSyncExternalStore(noChange, wasDismissed, () => true);
  const [dismissed, setDismissed] = useState(false);
  if (before || dismissed || state !== "off") return null;

  return (
    <section
      aria-labelledby="push-prompt"
      className="flex flex-col gap-3 rounded-control border border-line bg-surface p-4"
    >
      <h2 id="push-prompt" className="flex items-center gap-2 font-semibold">
        <Bell aria-hidden="true" className="size-5 text-jacaranda" strokeWidth={1.75} />
        {t("promptTitle")}
      </h2>
      <p className="text-small text-ink-muted">{t("hint")}</p>
      <FormAlert>{error}</FormAlert>
      <div className="flex gap-2">
        <Button size="sm" loading={busy} onClick={on}>
          {t("turnOn")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDismissed(true);
            try {
              localStorage.setItem(DISMISSED, "1");
            } catch {
              // Asked again next time
            }
          }}
        >
          {t("notNow")}
        </Button>
      </div>
    </section>
  );
}
