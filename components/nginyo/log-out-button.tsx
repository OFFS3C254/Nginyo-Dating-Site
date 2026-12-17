import { getTranslations } from "next-intl/server";

import { logOut } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";

export async function LogOutButton({ variant = "ghost" }: { variant?: "ghost" | "secondary" }) {
  const t = await getTranslations("Onboarding");
  return (
    <form action={logOut}>
      <Button type="submit" variant={variant} size="sm">
        {t("logOut")}
      </Button>
    </form>
  );
}
