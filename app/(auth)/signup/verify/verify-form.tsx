"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FieldError, FormAlert, FormStatus } from "@/components/nginyo/form";
import { Turnstile, type TurnstileHandle } from "@/components/nginyo/turnstile";
import { resendCode, verifyCode, type FormResult } from "../actions";
import { CodeInput } from "@/components/nginyo/code-input";

const RESEND_AFTER_SECONDS = 30;

export function VerifyForm({ siteKey, changeHref }: { siteKey: string; changeHref: string }) {
  const t = useTranslations("Verify");
  const [secondsLeft, setSecondsLeft] = useState(RESEND_AFTER_SECONDS);
  const [token, setToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const [state, action, pending] = useActionState<FormResult, FormData>(verifyCode, {});
  const [resendState, resendAction, resending] = useActionState<FormResult, FormData>(
    async (prev, form) => {
      const result = await resendCode(prev, form);
      turnstile.current?.reset();
      if (!result.error) setSecondsLeft(RESEND_AFTER_SECONDS);
      return result;
    },
    {},
  );

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const codeError = state.field === "code" ? state.error : undefined;
  const formError = (codeError ? undefined : state.error) ?? resendState.error;

  return (
    <div className="flex flex-col gap-6">
      <FormAlert>{formError}</FormAlert>
      <form action={action} className="flex flex-col gap-6" noValidate>
        <div className="flex flex-col gap-2">
          <span id="code-label" className="font-semibold">
            {t("codeLabel")}
          </span>
          <CodeInput
            invalid={Boolean(codeError)}
            describedBy={codeError ? "code-label code-error" : "code-label"}
          />
          <FieldError id="code-error">{codeError}</FieldError>
        </div>
        <Button type="submit" loading={pending}>
          {pending ? t("submitting") : t("submit")}
        </Button>
      </form>

      <form action={resendAction} className="flex flex-col gap-2">
        <input type="hidden" name="captchaToken" value={token ?? ""} />
        <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />
        {secondsLeft > 0 ? (
          <p className="text-small text-ink-muted" aria-live="off">
            {t("resendIn", { seconds: secondsLeft })}
          </p>
        ) : (
          <Button
            type="submit"
            variant="link"
            size="sm"
            className="self-start px-0"
            loading={resending}
            disabled={!token}
          >
            {t("resend")}
          </Button>
        )}
        <FormStatus>{resendState.notice}</FormStatus>
      </form>

      <Link
        href={changeHref}
        className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline-offset-4 hover:underline"
      >
        {t("changeNumber")}
      </Link>
    </div>
  );
}
