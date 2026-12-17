"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import type { Capture } from "./selfie-form";

type PublishDetail = { images?: { image: string; image_type_id: number }[] };

// Smile ID image types: 2 is the selfie, 6 a liveness frame.
const SELFIE = 2;
const LIVENESS = 6;

/** Smile ID's camera web component, with its liveness steps. */
export function SmileCamera({
  onCapture,
  onCancel,
}: {
  onCapture: (capture: Capture) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Selfie.camera");
  const ref = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    import("@smileid/web-sdk/smart-camera-web").then(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!loaded || !element) return;
    const publish = (event: Event) => {
      const images = (event as CustomEvent<PublishDetail>).detail?.images ?? [];
      const selfie = images.find((i) => i.image_type_id === SELFIE)?.image;
      if (!selfie) return onCancel();
      onCapture({
        selfie,
        liveness: images.filter((i) => i.image_type_id === LIVENESS).map((i) => i.image),
      });
    };
    element.addEventListener("smart-camera-web.publish", publish);
    element.addEventListener("smart-camera-web.cancelled", onCancel);
    element.addEventListener("smart-camera-web.close", onCancel);
    return () => {
      element.removeEventListener("smart-camera-web.publish", publish);
      element.removeEventListener("smart-camera-web.cancelled", onCancel);
      element.removeEventListener("smart-camera-web.close", onCancel);
    };
  }, [loaded, onCapture, onCancel]);

  return (
    <section aria-label={t("title")} className="flex flex-col gap-4">
      {loaded ? (
        <smart-camera-web ref={ref} theme-color="#5B3E96" />
      ) : (
        <p role="status" className="text-ink-muted">
          {t("starting")}
        </p>
      )}
      <Button type="button" variant="secondary" onClick={onCancel}>
        {t("cancel")}
      </Button>
    </section>
  );
}
