"use client";

import { useActionState, useRef, useState, startTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, FormAlert, inputClass } from "@/components/nginyo/form";
import { submitSelfie, type SelfieResult } from "./actions";
import { SimpleCamera } from "./simple-camera";
import { SmileCamera } from "./smile-camera";

export type Capture = { selfie: string; liveness: string[] };

export function SelfieForm({ camera }: { camera: "smileid" | "simple" }) {
  const t = useTranslations("Selfie");
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<SelfieResult, FormData>(submitSelfie, {});
  const [cameraOpen, setCameraOpen] = useState(false);
  const [localError, setLocalError] = useState<SelfieResult | null>(null);

  const shown = localError ?? state;
  const lastNameError = shown.field === "lastName" ? shown.error : undefined;
  const consentError = shown.field === "consent" ? shown.error : undefined;
  const formError = shown.field ? undefined : shown.error;

  function openCamera() {
    const form = new FormData(formRef.current!);
    if (String(form.get("lastName") ?? "").trim().length < 2) {
      setLocalError({ field: "lastName", error: t("errors.lastName") });
    } else if (form.get("consent") !== "on") {
      setLocalError({ field: "consent", error: t("errors.consent") });
    } else {
      setLocalError(null);
      setCameraOpen(true);
    }
  }

  function send(capture: Capture) {
    setCameraOpen(false);
    const form = new FormData(formRef.current!);
    form.set("selfie", capture.selfie);
    for (const frame of capture.liveness) form.append("liveness", frame);
    startTransition(() => action(form));
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => e.preventDefault()}
      className="flex flex-col gap-6"
    >
      <FormAlert>{formError}</FormAlert>

      <div className="flex flex-col gap-2">
        <label htmlFor="lastName" className="font-semibold">
          {t("lastName")}
        </label>
        <input
          id="lastName"
          name="lastName"
          autoComplete="family-name"
          className={inputClass}
          aria-invalid={lastNameError ? true : undefined}
          aria-describedby={lastNameError ? "lastName-hint lastName-error" : "lastName-hint"}
        />
        <FieldHint id="lastName-hint">{t("lastNameHint")}</FieldHint>
        <FieldError id="lastName-error">{lastNameError}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="consent"
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? "consent-error" : undefined}
            className="mt-0.5 size-6 shrink-0 accent-jacaranda"
          />
          <span>{t("consent")}</span>
        </label>
        <FieldError id="consent-error">{consentError}</FieldError>
      </div>

      <p className="text-small text-ink-muted">{t("tips")}</p>

      {cameraOpen ? (
        camera === "smileid" ? (
          <SmileCamera onCapture={send} onCancel={() => setCameraOpen(false)} />
        ) : (
          <SimpleCamera onCapture={send} onCancel={() => setCameraOpen(false)} />
        )
      ) : (
        <Button type="button" onClick={openCamera} loading={pending}>
          {pending ? t("sending") : t("start")}
        </Button>
      )}

      <Link
        href="/discover"
        className="flex min-h-11 items-center justify-center font-semibold text-jacaranda underline-offset-4 hover:underline"
      >
        {t("notNow")}
      </Link>
    </form>
  );
}
