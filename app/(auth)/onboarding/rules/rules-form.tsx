"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FieldError, FormAlert } from "@/components/nginyo/form";
import { acceptRules, type RulesResult } from "../actions";

export function RulesForm() {
  const t = useTranslations("Rules");
  const [state, action, pending] = useActionState<RulesResult, FormData>(acceptRules, {});
  const agreeError = state.field === "agree" ? state.error : undefined;

  return (
    <form action={action} noValidate className="flex flex-col gap-6">
      <FormAlert>{agreeError ? undefined : state.error}</FormAlert>
      <div className="flex flex-col gap-2">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="agree"
            aria-invalid={agreeError ? true : undefined}
            aria-describedby={agreeError ? "agree-error" : undefined}
            className="mt-0.5 size-6 shrink-0 accent-jacaranda"
          />
          <span>{t("agree")}</span>
        </label>
        <FieldError id="agree-error">{agreeError}</FieldError>
      </div>
      <Button type="submit" loading={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
