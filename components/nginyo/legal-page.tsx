import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "./auth-shell";

type Section = { title: string; body: string[] };

/** The terms and the privacy policy: drafts until a lawyer has approved them. */
export async function LegalPage({ page, other }: { page: "Terms" | "Privacy"; other: string }) {
  const t = await getTranslations(page);
  const sections = t.raw("sections") as Section[];
  return (
    <AppShell>
      <PageHeading title={t("title")} intro={t("intro")} />
      <p className="mb-8 rounded-control border border-line bg-surface p-4">{t("draft")}</p>
      <div className="flex flex-col gap-8">
        {sections.map((section) => (
          <section key={section.title} className="flex flex-col gap-2">
            <h2 className="font-display text-h3 font-semibold">{section.title}</h2>
            {section.body.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </section>
        ))}
        <Link
          href={other}
          className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline"
        >
          {t("other")}
        </Link>
      </div>
    </AppShell>
  );
}
