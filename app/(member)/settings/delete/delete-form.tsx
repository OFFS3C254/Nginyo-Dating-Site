"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { CodeInput } from "@/components/nginyo/code-input";
import { FieldError, FormAlert } from "@/components/nginyo/form";
import { Turnstile, type TurnstileHandle } from "@/components/nginyo/turnstile";
import { confirmDelete, sendDeleteCode, type DeleteResult } from "./actions";

export function DeleteForm({ siteKey, phone }: { siteKey: string; phone: string }) {
  const t = useTranslations("DeleteAccount");
  const [sendState, send, sending] = useActionState<DeleteResult, FormData>(sendDeleteCode, {});
  const [confirmState, confirm, deleting] = useActionState<DeleteResult, FormData>(
    confirmDelete,
    {},
  );
  const [token, setToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);

  const keep = (
    <Link
      href="/settings"
      className="flex min-h-11 items-center justify-center font-semibold text-jacaranda"
    >
      {t("cancel")}
    </Link>
  );

  if (!sendState.sent) {
    return (
      <form
        action={(data) => {
          turnstile.current?.reset(); // tokens work once
          send(data);
        }}
        noValidate
        className="flex flex-col gap-6"
      >
        <FormAlert>{sendState.error}</FormAlert>
        <p>{t("confirmIntro", { phone })}</p>
        <input type="hidden" name="captchaToken" value={token ?? ""} />
        <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />
        <Button type="submit" loading={sending} disabled={!token && !sending}>
          {sending ? t("sending") : token ? t("send") : t("botCheck")}
        </Button>
        {keep}
      </form>
    );
  }

  const codeError = confirmState.field === "code" ? confirmState.error : undefined;
  return (
    <form action={confirm} noValidate className="flex flex-col gap-6">
      <FormAlert>{codeError ? undefined : confirmState.error}</FormAlert>
      <p role="status">{t("sent", { phone })}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">{t("codeLabel")}</legend>
        <CodeInput
          invalid={Boolean(codeError)}
          describedBy={codeError ? "code-error" : undefined}
        />
        <FieldError id="code-error">{codeError}</FieldError>
      </fieldset>
      <Button type="submit" loading={deleting}>
        {deleting ? t("deleting") : t("submit")}
      </Button>
      {keep}
    </form>
  );
}
