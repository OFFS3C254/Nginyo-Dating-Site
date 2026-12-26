"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { FieldError, FormAlert } from "@/components/nginyo/form";
import { Button } from "@/components/ui/button";
import type { Pose } from "@/lib/verification/pose";
import { submitSelfie, type SelfieResult } from "./actions";
import { SelfieCamera } from "./selfie-camera";

export type Capture = { face: string; pose: string };

export function SelfieForm({ pose }: { pose: Pose }) {
  const t = useTranslations("Selfie");
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<SelfieResult, FormData>(submitSelfie, {});
  const [cameraOpen, setCameraOpen] = useState(false);
  const [missingConsent, setMissingConsent] = useState(false);
  const consentError =
    missingConsent || state.field === "consent" ? t("errors.consent") : undefined;

  function openCamera() {
    const agreed = new FormData(formRef.current!).get("consent") === "on";
    setMissingConsent(!agreed);
    setCameraOpen(agreed);
  }

  function send(capture: Capture) {
    setCameraOpen(false);
    const form = new FormData(formRef.current!);
    form.set("face", capture.face);
    form.set("pose", capture.pose);
    startTransition(() => action(form));
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => e.preventDefault()}
      className="flex flex-col gap-6"
    >
      <FormAlert>{state.field ? undefined : state.error}</FormAlert>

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
        <SelfieCamera pose={pose} onCapture={send} onCancel={() => setCameraOpen(false)} />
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
