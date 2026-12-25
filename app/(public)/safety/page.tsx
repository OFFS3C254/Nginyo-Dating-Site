import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HandCoins, MapPin, MessageCircle, Phone, Route, UsersRound, Wine } from "lucide-react";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";

const TIPS = [
  { key: "chat", icon: MessageCircle },
  { key: "public", icon: MapPin },
  { key: "tell", icon: UsersRound },
  { key: "travel", icon: Route },
  { key: "drink", icon: Wine },
  { key: "money", icon: HandCoins },
] as const;

/** Kenya's police and emergency lines, and the free 24-hour violence helpline. */
const NUMBERS = [
  { number: "999", key: "police" },
  { number: "112", key: "mobile" },
  { number: "1195", key: "violence" },
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SafetyPage");
  return { title: `${t("title")} | Nginyo` };
}

/** Kenyan meet-up safety tips (docs/03, safety centre). */
export default async function SafetyPage() {
  const t = await getTranslations("SafetyPage");
  return (
    <AppShell>
      <PageHeading title={t("title")} intro={t("intro")} />
      <div className="flex flex-col gap-8">
        <ul className="flex flex-col gap-5">
          {TIPS.map(({ key, icon: Icon }) => (
            <li key={key} className="flex gap-4">
              <Icon
                aria-hidden="true"
                className="mt-0.5 size-6 shrink-0 text-jacaranda"
                strokeWidth={1.75}
              />
              <div className="flex max-w-[65ch] flex-col gap-1">
                <h2 className="font-display text-h3 font-semibold">{t(`tips.${key}Title`)}</h2>
                <p className="text-ink-muted">{t(`tips.${key}Body`)}</p>
              </div>
            </li>
          ))}
        </ul>
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-h2 font-semibold">{t("wrongTitle")}</h2>
          <p>{t("wrongBody")}</p>
        </section>
        <section className="flex flex-col gap-3 rounded-control border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 font-display text-h3 font-semibold">
            <Phone aria-hidden="true" className="size-5 text-jacaranda" strokeWidth={1.75} />
            {t("helpTitle")}
          </h2>
          <ul className="flex flex-col">
            {NUMBERS.map(({ number, key }) => (
              <li key={number} className="flex items-center gap-3">
                <a
                  href={`tel:${number}`}
                  className="flex min-h-11 min-w-11 items-center font-semibold text-jacaranda underline"
                >
                  {number}
                </a>
                <span>{t(`numbers.${key}`)}</span>
              </li>
            ))}
          </ul>
        </section>
        <Link
          href="/rules"
          className="flex min-h-11 items-center font-semibold text-jacaranda underline"
        >
          {t("rules")}
        </Link>
      </div>
    </AppShell>
  );
}
