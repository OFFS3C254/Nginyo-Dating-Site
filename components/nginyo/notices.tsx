import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { dismissNotice } from "@/lib/notices/actions";
import { loadNotice } from "@/lib/notices";

/** What moderators need this member to know, one at a time, until dismissed. */
export async function Notices() {
  const notice = await loadNotice();
  if (!notice) return null;
  const t = await getTranslations("Notices");
  const name = notice.about_name ?? "";
  const warnings = ["harassment", "explicit", "contact"] as const;
  const warning = warnings.find((w) => w === notice.category) ?? "other";
  return (
    <section
      aria-labelledby="notice-title"
      className="mx-4 mt-2 flex flex-col gap-2 rounded-control border-2 border-jacaranda bg-surface p-4"
    >
      <h2 id="notice-title" className="font-display text-h3 font-semibold">
        {t(`${notice.kind}Title`, { name })}
      </h2>
      <p>{notice.kind === "warning" ? t(`warnings.${warning}`) : t(notice.kind, { name })}</p>
      <div className="flex flex-wrap items-center gap-x-4">
        <form action={dismissNotice}>
          <input type="hidden" name="id" value={notice.id} />
          <Button type="submit" variant="secondary" size="sm">
            {t("dismiss")}
          </Button>
        </form>
        {notice.kind === "warning" ? (
          <Link href="/rules" className="flex min-h-11 items-center font-semibold text-jacaranda">
            {t("rules")}
          </Link>
        ) : null}
        {notice.kind === "premium_ending" ? (
          <Link href="/premium" className="flex min-h-11 items-center font-semibold text-jacaranda">
            {t("renew")}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
