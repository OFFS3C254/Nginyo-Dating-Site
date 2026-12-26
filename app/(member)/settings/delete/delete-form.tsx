"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { FieldError, FormAlert } from "@/components/nginyo/form";
import { Button } from "@/components/ui/button";
import { deleteAccount, type DeleteResult } from "./actions";

export function DeleteForm() {
  const t = useTranslations("DeleteAccount");
  const [state, action, pending] = useActionState<DeleteResult, FormData>(deleteAccount, {});
  const sureError = state.field === "sure" ? state.error : undefined;
  return (
    <form action={action} noValidate className="flex flex-col gap-6">
      <FormAlert>{sureError ? undefined : state.error}</FormAlert>
      <div className="flex flex-col gap-2">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="sure"
            aria-invalid={sureError ? true : undefined}
            aria-describedby={sureError ? "sure-error" : undefined}
            className="mt-0.5 size-6 shrink-0 accent-jacaranda"
          />
          <span>{t("sure")}</span>
        </label>
        <FieldError id="sure-error">{sureError}</FieldError>
      </div>
      <Button type="submit" loading={pending}>
        {pending ? t("deleting") : t("submit")}
      </Button>
      <Link
        href="/settings"
        className="flex min-h-11 items-center justify-center font-semibold text-jacaranda"
      >
        {t("cancel")}
      </Link>
    </form>
  );
}
