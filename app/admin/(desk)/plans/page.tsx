import { getTranslations } from "next-intl/server";

import { StaffForm, TextField } from "@/components/nginyo/admin/staff-form";
import { Done, Loading, Panel } from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { savePlan, saveSettings } from "@/lib/admin/actions";
import { requireStaff } from "@/lib/admin/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type PlanRow = {
  id: string;
  name: string;
  duration_days: number;
  price_kes: number;
  sort_order: number;
  is_active: boolean;
};

async function PlanForm({ plan }: { plan?: PlanRow }) {
  const t = await getTranslations("Admin.plans");
  return (
    <StaffForm
      // Shows what was saved, also when someone else changed it
      key={plan ? JSON.stringify(plan) : "new"}
      action={savePlan}
      submit={t(plan ? "save" : "add")}
      label={plan ? t("editPlan", { name: plan.name }) : t("newPlan")}
    >
      {plan ? <input type="hidden" name="id" value={plan.id} /> : null}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <TextField label={t("name")} name="name" defaultValue={plan?.name} maxLength={60} />
        <TextField
          label={t("price")}
          name="price"
          inputMode="numeric"
          defaultValue={plan?.price_kes}
        />
        <TextField
          label={t("days")}
          name="days"
          inputMode="numeric"
          defaultValue={plan?.duration_days}
        />
        <TextField
          label={t("sort")}
          name="sort"
          inputMode="numeric"
          defaultValue={plan?.sort_order}
        />
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          name="active"
          defaultChecked={plan?.is_active ?? true}
          className="size-5 accent-jacaranda"
        />
        {t("active")}
      </label>
    </StaffForm>
  );
}

async function PlansContent({ searchParams }: PageProps<"/admin/plans">) {
  await requireStaff("admin");
  const t = await getTranslations("Admin.plans");
  const db = createSupabaseAdminClient();
  const [plans, settings] = await Promise.all([
    db
      .from("plans")
      .select("id, name, duration_days, price_kes, sort_order, is_active")
      .order("is_active", { ascending: false })
      .order("sort_order"),
    db
      .from("app_settings")
      .select("free_daily_likes, reminder_days_before_expiry, invite_code")
      .single(),
  ]);
  if (plans.error || settings.error) throw new Error("Could not load plans and settings");

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      {plans.data.map((plan) => (
        <Panel key={plan.id} title={plan.is_active ? plan.name : t("off", { name: plan.name })}>
          <PlanForm plan={plan} />
        </Panel>
      ))}
      <Panel title={t("newPlan")}>
        <PlanForm />
      </Panel>
      <Panel title={t("settings")}>
        <StaffForm
          key={JSON.stringify(settings.data)}
          action={saveSettings}
          submit={t("saveSettings")}
          label={t("settings")}
        >
          <TextField
            label={t("likes")}
            hint={t("likesHint")}
            name="likes"
            inputMode="numeric"
            defaultValue={settings.data.free_daily_likes}
          />
          <TextField
            label={t("reminders")}
            hint={t("remindersHint")}
            name="reminders"
            defaultValue={settings.data.reminder_days_before_expiry.join(", ")}
          />
          <TextField
            label={t("invite")}
            hint={t("inviteHint")}
            name="invite"
            autoComplete="off"
            defaultValue={settings.data.invite_code ?? ""}
          />
        </StaffForm>
      </Panel>
    </>
  );
}

export default function PlansPage(props: PageProps<"/admin/plans">) {
  return (
    <Loading>
      <PlansContent {...props} />
    </Loading>
  );
}
