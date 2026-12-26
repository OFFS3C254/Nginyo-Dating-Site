"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";

import { CodeInput } from "@/components/nginyo/code-input";
import { FieldError, FormAlert } from "@/components/nginyo/form";
import { Button } from "@/components/ui/button";
import { confirmCode, startSetup, type SetupResult } from "./actions";

function EnterCode() {
  const t = useTranslations("Admin.code");
  const [state, action, pending] = useActionState(confirmCode, {});
  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <div className="flex flex-col gap-2">
        <span id="code-label" className="font-semibold">
          {t("label")}
        </span>
        <CodeInput
          invalid={Boolean(state.error)}
          describedBy={state.error ? "code-label code-error" : "code-label"}
        />
        <FieldError id="code-error">{state.error}</FieldError>
      </div>
      <Button type="submit" loading={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}

export function CodeForm({ enrolled }: { enrolled: boolean }) {
  const t = useTranslations("Admin.code");
  const [setup, start, starting] = useActionState<SetupResult>(startSetup, {});
  if (enrolled) return <EnterCode />;
  if (!setup.qr) {
    return (
      <form action={start} className="flex flex-col gap-6">
        <FormAlert>{setup.error}</FormAlert>
        <Button type="submit" loading={starting}>
          {t("start")}
        </Button>
      </form>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <p>{t("scan")}</p>
      {/* White behind the code in dark mode too, or phones can't read it */}
      {/* eslint-disable-next-line @next/next/no-img-element -- made for this one login */}
      <img
        src={setup.qr}
        alt={t("qrAlt")}
        className="size-48 self-center rounded-control bg-[white] p-2"
      />
      <p className="text-small text-ink-muted">
        {t("typeInstead")}{" "}
        <code
          data-testid="authenticator-key"
          className="font-sans font-semibold break-all text-ink"
        >
          {setup.secret}
        </code>
      </p>
      <EnterCode />
    </div>
  );
}
