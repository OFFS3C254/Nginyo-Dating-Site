import Link from "next/link";
import { getTranslations } from "next-intl/server";

// Placeholder until Phase 1 builds phone sign-up.
export default async function SignupPage() {
  const t = await getTranslations("Signup");
  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-4 py-12">
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <p className="text-ink-muted">{t("comingSoon")}</p>
      <Link
        href="/"
        className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline-offset-4 hover:underline"
      >
        {t("back")}
      </Link>
    </main>
  );
}
