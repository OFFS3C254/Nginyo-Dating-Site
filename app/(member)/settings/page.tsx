import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { FormAlert } from "@/components/nginyo/form";
import { GoogleButton } from "@/components/nginyo/google-button";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { PushSetting } from "@/components/nginyo/push";
import { Button } from "@/components/ui/button";
import { googleIsOn, loadGoogle } from "@/lib/auth/google";
import { connectGoogle, disconnectGoogle } from "@/lib/auth/google-actions";
import { requireLiveMember } from "@/lib/auth/member";
import { formatKenyanPhone } from "@/lib/phone";
import { pushPublicKey } from "@/lib/push/send";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { setHideDistance, setPaused } from "./actions";

/** An on/off setting that saves at once. Works without JavaScript. */
function SettingSwitch({
  id,
  label,
  hint,
  on,
  action,
}: {
  id: string;
  label: string;
  hint: string;
  on: boolean;
  action: (form: FormData) => Promise<void>;
}) {
  return (
    <form action={action} className="flex items-start justify-between gap-4 py-4">
      <div className="flex flex-col gap-1">
        <span id={`${id}-label`} className="font-semibold">
          {label}
        </span>
        <span id={`${id}-hint`} className="text-small text-ink-muted">
          {hint}
        </span>
      </div>
      <input type="hidden" name="value" value={on ? "off" : "on"} />
      <button
        type="submit"
        role="switch"
        aria-checked={on}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        className="grid h-11 shrink-0 place-items-center"
      >
        <span
          className={cn(
            "flex h-7 w-12 items-center rounded-full p-1 transition-colors motion-reduce:transition-none",
            on ? "bg-jacaranda" : "bg-line",
          )}
        >
          <span
            className={cn(
              "size-5 rounded-full bg-surface transition-transform motion-reduce:transition-none",
              on && "translate-x-5",
            )}
          />
        </span>
      </button>
    </form>
  );
}

/** Connect Google, for logging in without an SMS; or disconnect it. */
async function GoogleSetting() {
  const google = await loadGoogle();
  if (!googleIsOn() && !google) return null;
  const t = await getTranslations("Google");
  return (
    <div className="flex flex-col items-start gap-2">
      <h3 className="font-semibold">{t("title")}</h3>
      <p className="text-ink-muted">
        {google ? t("connected", { email: google.email }) : t("hint")}
      </p>
      {google ? (
        <form action={disconnectGoogle}>
          <Button type="submit" variant="secondary" size="sm">
            {t("disconnect")}
          </Button>
        </form>
      ) : (
        <form action={connectGoogle}>
          <GoogleButton label={t("connect")} />
        </form>
      )}
    </div>
  );
}

const GOOGLE_RESULTS = [
  "existing",
  "done",
  "disconnected",
  "cancelled",
  "failed",
  "taken",
] as const;

/** What just happened with Google, from ?google= in the address. */
async function GoogleResult({ searchParams }: Pick<PageProps<"/settings">, "searchParams">) {
  const { google } = await searchParams;
  const result = GOOGLE_RESULTS.find((r) => r === google);
  if (!result) return null;
  const t = await getTranslations("Google");
  const good = result === "existing" || result === "done" || result === "disconnected";
  return (
    <div className="mb-6">
      {good ? (
        <p role="status" className="rounded-control border border-line bg-surface p-3">
          {t(result)}
        </p>
      ) : (
        <FormAlert>{t(result)}</FormAlert>
      )}
    </div>
  );
}

async function SettingsContent() {
  const member = await requireLiveMember();
  const t = await getTranslations("Settings");
  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("status, hide_distance")
    .eq("id", member.id)
    .single();
  if (error) throw new Error("Could not load settings");

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="visibility" className="flex flex-col">
        <h2 id="visibility" className="font-display text-h3 font-semibold">
          {t("visibility")}
        </h2>
        <div className="divide-y divide-line">
          <SettingSwitch
            id="pause"
            label={t("pause")}
            hint={t("pauseHint")}
            on={profile.status === "paused"}
            action={setPaused}
          />
          <SettingSwitch
            id="hideDistance"
            label={t("hideDistance")}
            hint={t("hideDistanceHint")}
            on={profile.hide_distance}
            action={setHideDistance}
          />
          <Link
            href="/settings/blocked"
            className="flex min-h-14 items-center justify-between rounded-control font-semibold"
          >
            {t("blocked")}
            <ChevronRight aria-hidden="true" className="size-5 text-ink-muted" />
          </Link>
          <Link
            href="/settings/past-matches"
            className="flex min-h-14 items-center justify-between rounded-control font-semibold"
          >
            {t("pastMatches")}
            <ChevronRight aria-hidden="true" className="size-5 text-ink-muted" />
          </Link>
        </div>
      </section>

      <section aria-labelledby="notifications" className="flex flex-col">
        <h2 id="notifications" className="font-display text-h3 font-semibold">
          {t("notifications")}
        </h2>
        <PushSetting publicKey={pushPublicKey()} />
      </section>

      <section aria-labelledby="account" className="flex flex-col gap-4">
        <h2 id="account" className="font-display text-h3 font-semibold">
          {t("account")}
        </h2>
        <p className="text-ink-muted">
          {t("loggedInAs", { phone: formatKenyanPhone(member.phone) })}
        </p>
        <GoogleSetting />
        <Link
          href="/safety"
          className="flex min-h-11 items-center justify-between rounded-control font-semibold"
        >
          {t("safety")}
          <ChevronRight aria-hidden="true" className="size-5 text-ink-muted" />
        </Link>
        <Link
          href="/premium"
          className="flex min-h-11 items-center justify-between rounded-control font-semibold"
        >
          {t("premium")}
          <ChevronRight aria-hidden="true" className="size-5 text-ink-muted" />
        </Link>
        <LogOutButton variant="secondary" />
        <Link
          href="/settings/delete"
          className="flex min-h-11 items-center justify-between rounded-control font-semibold text-jacaranda"
        >
          {t("delete")}
          <ChevronRight aria-hidden="true" className="size-5" />
        </Link>
      </section>
    </div>
  );
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const t = await getTranslations("Settings");
  return (
    <AppShell tabs>
      <PageHeading title={t("title")} />
      <Suspense fallback={null}>
        <GoogleResult searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <SettingsContent />
      </Suspense>
    </AppShell>
  );
}
