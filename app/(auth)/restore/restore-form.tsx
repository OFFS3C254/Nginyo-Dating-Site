"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/nginyo/form";
import { restoreAccount } from "./actions";

export function RestoreForm() {
  const t = useTranslations("Restore");
  const [state, action, pending] = useActionState(restoreAccount, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <FormAlert>{state.error}</FormAlert>
      <Button type="submit" loading={pending}>
        {pending ? t("restoring") : t("submit")}
      </Button>
    </form>
  );
}
