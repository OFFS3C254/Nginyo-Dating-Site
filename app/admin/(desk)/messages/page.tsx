import { getTranslations } from "next-intl/server";

import { DecisionForm } from "@/components/nginyo/admin/staff-form";
import {
  Done,
  Loading,
  MemberLink,
  Nothing,
  Panel,
  Stamp,
  Status,
} from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { decide } from "@/lib/admin/actions";
import { loadQueue } from "@/lib/admin/queue";
import { requireStaff } from "@/lib/admin/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const CATEGORY = { contact: "contact", money: "selling", sale: "selling" } as const;

async function MessagesContent({ searchParams }: PageProps<"/admin/messages">) {
  await requireStaff();
  const t = await getTranslations("Admin.messages");
  const tKind = await getTranslations("Admin.rules.kinds");
  const queue = await loadQueue("message");
  const { data, error } = await createSupabaseAdminClient()
    .from("message_flags")
    .select("id, sender_id, sender_name, kinds, body, sent_at")
    .in(
      "id",
      queue.map((q) => q.id),
    );
  if (error) throw new Error(`Could not load flagged messages (${error.code})`);
  const flags = queue.flatMap((q) => data.find((f) => f.id === q.id) ?? []);

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      {flags.length === 0 ? <Nothing>{t("empty")}</Nothing> : null}
      <ul className="flex flex-col gap-6">
        {flags.map((f) => (
          <li key={f.id}>
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h2>
                  <MemberLink id={f.sender_id}>{f.sender_name}</MemberLink>
                </h2>
                <span className="text-small text-ink-muted">
                  <Stamp at={f.sent_at} />
                </span>
              </div>
              <Status tone="waiting">{f.kinds.map((k) => tKind(k)).join(", ")}</Status>
              <p className="rounded-control bg-jacaranda-mist p-3 break-words whitespace-pre-wrap">
                {f.body}
              </p>
              <DecisionForm
                action={decide}
                kind="message"
                id={f.id}
                category={f.kinds.length === 1 ? CATEGORY[f.kinds[0]] : ""}
                choices={f.sender_id ? ["dismiss", "warn", "suspend", "ban"] : ["dismiss"]}
                label={t("decideOn", { name: f.sender_name })}
              />
            </Panel>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function MessagesPage(props: PageProps<"/admin/messages">) {
  return (
    <Loading>
      <MessagesContent {...props} />
    </Loading>
  );
}
