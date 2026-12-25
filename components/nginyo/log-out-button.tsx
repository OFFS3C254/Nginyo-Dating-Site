import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { LogOutForm } from "./log-out-form";

export async function LogOutButton({ variant = "ghost" }: { variant?: "ghost" | "secondary" }) {
  const t = await getTranslations("Onboarding");
  return (
    <LogOutForm>
      <Button type="submit" variant={variant} size="sm">
        {t("logOut")}
      </Button>
    </LogOutForm>
  );
}
