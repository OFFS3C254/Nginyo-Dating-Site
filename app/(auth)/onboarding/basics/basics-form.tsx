"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, FormAlert, inputClass } from "@/components/nginyo/form";
import { ProfileChoiceFields, type County } from "@/components/nginyo/profile-fields";
import { useReady } from "@/lib/use-ready";
import { saveBasics, type BasicsResult } from "../actions";

export type { County };
export type BasicsDefaults = {
  firstName: string;
  gender: string;
  genderSelfDescribed: string;
  showMe: string[];
  lookingFor: string[];
  townId: string;
  countyCode: number | null;
} | null;

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("en-KE", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, i, 1)),
  ),
);

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

export function BasicsForm({
  counties,
  defaults,
  needsInvite,
  storedDateOfBirth,
}: {
  counties: County[];
  defaults: BasicsDefaults;
  /** During the private beta. */
  needsInvite: boolean;
  storedDateOfBirth: string | null;
}) {
  const t = useTranslations("Basics");
  const [state, action] = useActionState<BasicsResult, FormData>(saveBasics, {});
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const ready = useReady();
  const confirmRef = useRef<HTMLDivElement>(null);
  // The confirm panel shows for a "confirm" answer until "Change it" is pressed.
  const [dismissed, setDismissed] = useState<BasicsResult | null>(null);
  const confirming =
    state.status === "confirm" && state !== dismissed ? (state.confirmDate ?? null) : null;
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  // Submitted by hand so the browser doesn't clear the form after the action.
  function submit(extra?: Record<string, string>) {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    for (const [key, value] of Object.entries(extra ?? {})) data.set(key, value);
    startTransition(() => action(data));
  }

  const describe = (id: string, hint: boolean, error?: string) =>
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-6"
    >
      <FormAlert>{state.status === "error" ? state.formError : undefined}</FormAlert>

      {/* inert, not disabled: disabled fields would be left out of the form data */}
      <div
        inert={Boolean(confirming)}
        className={confirming ? "flex flex-col gap-6 opacity-60" : "flex flex-col gap-6"}
      >
        {needsInvite ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="invite" className="font-semibold">
              {t("invite")}
            </label>
            <input
              id="invite"
              name="invite"
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={24}
              aria-invalid={errors.invite ? true : undefined}
              aria-describedby={describe("invite", true, errors.invite)}
              className={inputClass}
            />
            <FieldHint id="invite-hint">{t("inviteHint")}</FieldHint>
            <FieldError id="invite-error">{errors.invite}</FieldError>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <label htmlFor="firstName" className="font-semibold">
            {t("firstName")}
          </label>
          <input
            id="firstName"
            name="firstName"
            autoComplete="given-name"
            maxLength={30}
            defaultValue={defaults?.firstName}
            aria-invalid={errors.firstName ? true : undefined}
            aria-describedby={describe("firstName", true, errors.firstName)}
            className={inputClass}
          />
          <FieldHint id="firstName-hint">{t("firstNameHint")}</FieldHint>
          <FieldError id="firstName-error">{errors.firstName}</FieldError>
        </div>

        {storedDateOfBirth ? (
          <p className="text-ink-muted">
            {t("storedDateOfBirth", { date: longDate(storedDateOfBirth) })}
          </p>
        ) : (
          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={describe("dob", true, errors.dateOfBirth)}
          >
            <legend className="mb-2 font-semibold">{t("dateOfBirth")}</legend>
            <div className="grid grid-cols-[4rem_minmax(0,1fr)_5.5rem] gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="day" className="text-small text-ink-muted">
                  {t("day")}
                </label>
                <input
                  id="day"
                  name="day"
                  inputMode="numeric"
                  autoComplete="bday-day"
                  maxLength={2}
                  aria-invalid={errors.dateOfBirth ? true : undefined}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="month" className="text-small text-ink-muted">
                  {t("month")}
                </label>
                <select
                  id="month"
                  name="month"
                  autoComplete="bday-month"
                  defaultValue=""
                  aria-invalid={errors.dateOfBirth ? true : undefined}
                  className={inputClass}
                >
                  <option value="" disabled>
                    {t("monthPlaceholder")}
                  </option>
                  {MONTHS.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="year" className="text-small text-ink-muted">
                  {t("year")}
                </label>
                <input
                  id="year"
                  name="year"
                  inputMode="numeric"
                  autoComplete="bday-year"
                  maxLength={4}
                  aria-invalid={errors.dateOfBirth ? true : undefined}
                  className={inputClass}
                />
              </div>
            </div>
            <FieldHint id="dob-hint">{t("dateOfBirthHint")}</FieldHint>
            <FieldError id="dob-error">{errors.dateOfBirth}</FieldError>
          </fieldset>
        )}

        <ProfileChoiceFields counties={counties} defaults={defaults} errors={errors} />

        <div className="flex flex-col gap-2">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="consent"
              defaultChecked={Boolean(defaults)}
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={errors.consent ? "consent-error" : undefined}
              className="mt-0.5 size-6 shrink-0 accent-jacaranda"
            />
            <span>{t("consent")}</span>
          </label>
          <FieldError id="consent-error">{errors.consent}</FieldError>
        </div>
      </div>

      {confirming ? (
        <div
          ref={confirmRef}
          tabIndex={-1}
          role="alertdialog"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-body"
          className="flex flex-col gap-4 rounded-card border-2 border-jacaranda bg-surface p-5"
        >
          <h2 id="confirm-title" className="font-display text-h3 font-semibold">
            {t("confirmTitle")}
          </h2>
          <p id="confirm-body">{t("confirmBody", { date: longDate(confirming) })}</p>
          <Button
            type="button"
            loading={pending}
            onClick={() => submit({ confirmedDate: confirming })}
          >
            {pending ? t("saving") : t("confirmYes")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              setDismissed(state);
              formRef.current?.querySelector<HTMLInputElement>("#day")?.focus();
            }}
          >
            {t("confirmChange")}
          </Button>
        </div>
      ) : (
        <Button type="submit" loading={pending} disabled={!ready}>
          {pending ? t("saving") : t("submit")}
        </Button>
      )}
    </form>
  );
}
