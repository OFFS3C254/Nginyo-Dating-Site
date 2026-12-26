"use client";

import { startTransition, useActionState, useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { Chip, FieldHint, FormAlert, inputClass } from "@/components/nginyo/form";
import { Button } from "@/components/ui/button";
import type { StaffResult } from "@/lib/admin/actions";
import { CATEGORIES, NO_WARNING } from "@/lib/admin/types";
import { cn } from "@/lib/utils";
import { useReady } from "@/lib/use-ready";

type Action = (prev: StaffResult, form: FormData) => Promise<StaffResult>;

/** A form for one staff action: shows what went wrong, and a spinner. */
export function StaffForm({
  action,
  submit,
  variant = "secondary",
  label,
  className,
  children,
}: {
  action: Action;
  submit: string;
  variant?: "primary" | "secondary" | "ghost";
  /** Tells apart forms that look the same, for screen readers. */
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  const ready = useReady();
  const [state, run, pending] = useActionState(action, {});
  return (
    <form
      // Not `action={run}`: that would clear what was typed when it's refused
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => run(form));
      }}
      aria-label={label}
      noValidate
      className={cn("flex flex-col gap-4", className)}
    >
      {children}
      <FormAlert>{state.error}</FormAlert>
      <Button
        type="submit"
        disabled={!ready}
        variant={variant}
        size="sm"
        loading={pending}
        className="self-start"
      >
        {submit}
      </Button>
    </form>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (props: { id: string; "aria-describedby"?: string; className: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint ? <FieldHint id={`${id}-hint`}>{hint}</FieldHint> : null}
      {children({
        id,
        "aria-describedby": hint ? `${id}-hint` : undefined,
        className: inputClass,
      })}
    </div>
  );
}

export function TextField({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & Omit<React.ComponentProps<"input">, "id" | "className">) {
  return (
    <Field label={label} hint={hint}>
      {(props) => <input {...props} {...input} />}
    </Field>
  );
}

export function ReasonField() {
  const t = useTranslations("Admin.decide");
  return (
    <Field label={t("reason")} hint={t("reasonHint")}>
      {({ className, ...props }) => (
        <textarea
          {...props}
          name="reason"
          rows={2}
          maxLength={500}
          className={cn(className, "h-auto py-3")}
        />
      )}
    </Field>
  );
}

type Choice = "dismiss" | "warn" | "suspend" | "ban" | "lift";

/** Dismiss, warn, suspend or ban, following the moderator handbook. */
export function DecisionForm({
  action,
  kind,
  id,
  choices,
  category = "",
  label,
}: {
  action: Action;
  kind: "report" | "message" | "member";
  id: string;
  choices: Choice[];
  category?: string;
  label: string;
}) {
  const t = useTranslations("Admin.decide");
  const hintId = useId();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [about, setAbout] = useState(category);
  const needsCategory = choice !== null && choice !== "dismiss" && choice !== "lift";
  return (
    <StaffForm action={action} submit={t("submit")} label={label}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <fieldset aria-describedby={choice ? hintId : undefined}>
        <legend className="mb-2 font-semibold">{t("title")}</legend>
        <div className="flex flex-wrap gap-2">
          {choices.map((c) => (
            <Chip
              key={c}
              type="radio"
              name="action"
              value={c}
              label={t(`actions.${c}`)}
              onChange={() => setChoice(c)}
            />
          ))}
        </div>
      </fieldset>
      {choice ? (
        <FieldHint id={hintId}>
          {choice === "suspend" && about === "under_18" ? t("hints.minor") : t(`hints.${choice}`)}
        </FieldHint>
      ) : null}
      {needsCategory ? (
        <Field label={t("category")}>
          {(props) => (
            <select
              {...props}
              name="category"
              value={about}
              onChange={(e) => setAbout(e.currentTarget.value)}
            >
              <option value="">{t("choose")}</option>
              {CATEGORIES.filter((c) => choice !== "warn" || !NO_WARNING.includes(c)).map((c) => (
                <option key={c} value={c}>
                  {t(`categories.${c}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}
      <ReasonField />
    </StaffForm>
  );
}
