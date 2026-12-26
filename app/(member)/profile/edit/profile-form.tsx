"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, FormAlert, inputClass } from "@/components/nginyo/form";
import {
  ProfileChoiceFields,
  type ChoiceDefaults,
  type County,
} from "@/components/nginyo/profile-fields";
import { cn } from "@/lib/utils";
import { BIO_MAX } from "@/lib/validation/profile";
import { saveProfile, type ProfileEditResult } from "../actions";
import { useReady } from "@/lib/use-ready";

export function ProfileForm({
  counties,
  defaults,
}: {
  counties: County[];
  defaults: NonNullable<ChoiceDefaults> & { firstName: string; bio: string };
}) {
  const t = useTranslations("EditProfile");
  const basics = useTranslations("Basics");
  const ready = useReady();
  const [state, action, pending] = useActionState<ProfileEditResult, FormData>(saveProfile, {});
  const [bioLength, setBioLength] = useState(defaults.bio.length);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors ?? {};

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        // Submitted by hand so the fields keep their values after an error.
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-6"
    >
      <FormAlert>{state.formError}</FormAlert>

      <div className="flex flex-col gap-2">
        <label htmlFor="firstName" className="font-semibold">
          {basics("firstName")}
        </label>
        <input
          id="firstName"
          name="firstName"
          autoComplete="given-name"
          maxLength={30}
          defaultValue={defaults.firstName}
          aria-invalid={errors.firstName ? true : undefined}
          aria-describedby={errors.firstName ? "firstName-hint firstName-error" : "firstName-hint"}
          className={inputClass}
        />
        <FieldHint id="firstName-hint">{basics("firstNameHint")}</FieldHint>
        <FieldError id="firstName-error">{errors.firstName}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="bio" className="font-semibold">
          {t("bio")}
        </label>
        <textarea
          id="bio"
          name="bio"
          rows={5}
          maxLength={BIO_MAX}
          defaultValue={defaults.bio}
          onChange={(e) => setBioLength(e.currentTarget.value.length)}
          aria-invalid={errors.bio ? true : undefined}
          aria-describedby={errors.bio ? "bio-hint bio-count bio-error" : "bio-hint bio-count"}
          className={cn(inputClass, "h-auto min-h-32 py-3")}
        />
        <FieldHint id="bio-hint">{t("bioHint")}</FieldHint>
        <p id="bio-count" className="text-small text-ink-muted">
          {t("bioCount", { count: bioLength, max: BIO_MAX })}
        </p>
        <FieldError id="bio-error">{errors.bio}</FieldError>
      </div>

      <ProfileChoiceFields counties={counties} defaults={defaults} errors={errors} />

      <Button type="submit" disabled={!ready} loading={pending}>
        {pending ? basics("saving") : t("submit")}
      </Button>
      <Link
        href="/profile"
        className="flex min-h-11 items-center justify-center font-semibold text-jacaranda"
      >
        {t("cancel")}
      </Link>
    </form>
  );
}
