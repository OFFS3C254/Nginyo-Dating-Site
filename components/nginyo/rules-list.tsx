import { getTranslations } from "next-intl/server";
import { Ban, BadgeCheck, Cake, EyeOff, HandCoins, Heart, PhoneOff } from "lucide-react";

const RULES = [
  { key: "adults", icon: Cake },
  { key: "real", icon: BadgeCheck },
  { key: "sale", icon: Ban },
  { key: "respect", icon: Heart },
  { key: "explicit", icon: EyeOff },
  { key: "money", icon: HandCoins },
  { key: "contact", icon: PhoneOff },
] as const;

/** The community rules. Shown on /rules and agreed to during onboarding. */
export async function RulesList() {
  const t = await getTranslations("Rules");
  return (
    <div className="flex flex-col gap-6">
      <ol className="flex flex-col gap-5">
        {RULES.map(({ key, icon: Icon }) => (
          <li key={key} className="flex gap-4">
            <Icon
              aria-hidden="true"
              className="mt-0.5 size-6 shrink-0 text-jacaranda"
              strokeWidth={1.75}
            />
            <div className="flex max-w-[65ch] flex-col gap-1">
              <h2 className="font-display text-h3 font-semibold">{t(`items.${key}Title`)}</h2>
              <p className="text-ink-muted">{t(`items.${key}Body`)}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="max-w-[65ch] text-ink-muted">{t("enforcement")}</p>
    </div>
  );
}
