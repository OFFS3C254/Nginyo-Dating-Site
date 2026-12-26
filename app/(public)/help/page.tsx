import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";

type Group = { title: string; articles: { question: string; answer: string[] }[] };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Help");
  return { title: `${t("title")} | Nginyo` };
}

/** Short answers in five groups (docs/07, Member help centre). */
export default async function HelpPage() {
  const t = await getTranslations("Help");
  return (
    <AppShell>
      <PageHeading title={t("title")} intro={t("intro")} />
      <div className="flex flex-col gap-8">
        {(t.raw("groups") as Group[]).map((group) => (
          <section key={group.title}>
            <h2 className="font-display text-h3 font-semibold">{group.title}</h2>
            <div className="divide-y divide-line">
              {group.articles.map(({ question, answer }) => (
                <details key={question} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-control py-2 font-semibold [&::-webkit-details-marker]:hidden">
                    {question}
                    <ChevronDown
                      aria-hidden="true"
                      className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>
                  <div className="flex flex-col gap-2 pb-4">
                    {answer.map((text) => (
                      <p key={text}>{text}</p>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
        <nav aria-label={t("more")} className="flex flex-col">
          {(["safety", "rules", "terms", "privacy"] as const).map((page) => (
            <Link
              key={page}
              href={`/${page}`}
              className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline"
            >
              {t(`links.${page}`)}
            </Link>
          ))}
        </nav>
      </div>
    </AppShell>
  );
}
