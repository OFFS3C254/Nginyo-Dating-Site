"use client";

import { useActionState, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, FormAlert } from "@/components/nginyo/form";
import { Turnstile, type TurnstileHandle } from "@/components/nginyo/turnstile";
import { sendCode, type FormResult } from "./actions";

export function SignupForm({ siteKey }: { siteKey: string }) {
  const t = useTranslations("Signup");
  const [token, setToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const [state, action, pending] = useActionState<FormResult & { typed?: string }, FormData>(
    async (prev, form) => {
      const result = await sendCode(prev, form);
      turnstile.current?.reset(); // tokens work once
      return { ...result, typed: String(form.get("phone") ?? "") };
    },
    {},
  );
  const phoneError = state.field === "phone" ? state.error : undefined;
  const formError = phoneError ? undefined : state.error;

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <FormAlert>{formError}</FormAlert>
      <div className="flex flex-col gap-2">
        <label htmlFor="phone" className="font-semibold">
          {t("phoneLabel")}
        </label>
        <div className="flex h-12 overflow-hidden rounded-control bg-jacaranda-mist has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-jacaranda has-aria-invalid:border-2 has-aria-invalid:border-flame has-aria-invalid:bg-surface">
          <span className="flex items-center border-r border-line px-3.5 font-semibold text-jacaranda">
            +254
          </span>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="712 345 678"
            required
            // Keeps the number when the form shows an error. Not a controlled input:
            // that wipes what was typed before a slow phone finished loading the page.
            defaultValue={state.typed}
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={phoneError ? "phone-hint phone-error" : "phone-hint"}
            className="min-w-0 flex-1 bg-transparent px-3.5 text-body text-ink outline-none placeholder:text-ink-muted"
          />
        </div>
        <FieldHint id="phone-hint">{t("phoneHint")}</FieldHint>
        <FieldError id="phone-error">{phoneError}</FieldError>
      </div>

      <input type="hidden" name="captchaToken" value={token ?? ""} />
      <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />

      <Button type="submit" loading={pending} disabled={!token && !pending}>
        {pending ? t("sending") : token ? t("send") : t("botCheck")}
      </Button>
    </form>
  );
}
