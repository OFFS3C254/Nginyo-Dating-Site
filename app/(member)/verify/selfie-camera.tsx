"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/nginyo/form";
import type { Pose } from "@/lib/verification/pose";
import type { Capture } from "./selfie-form";

/** Two pictures from the front camera: the face, then the face with a pose. */
export function SelfieCamera({
  pose,
  onCapture,
  onCancel,
}: {
  pose: Pose;
  onCapture: (capture: Capture) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Selfie.camera");
  const tPose = useTranslations("Selfie.poses");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<"denied" | "missing" | null>(null);
  const [ready, setReady] = useState(false);
  const [face, setFace] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => setProblem("missing"));
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((track) => track.stop());
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((error: DOMException) =>
        setProblem(error.name === "NotAllowedError" ? "denied" : "missing"),
      );
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function take() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const scale = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL("image/jpeg", 0.85);
    if (face) onCapture({ face, pose: image });
    else setFace(image);
  }

  return (
    <section aria-label={t("title")} className="flex flex-col gap-4">
      {problem ? null : (
        <p role="status" className="font-semibold">
          {face ? t("second", { pose: tPose(pose) }) : t("first")}
        </p>
      )}
      {problem ? (
        <FormAlert>{t(problem)}</FormAlert>
      ) : (
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-card bg-ink">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            aria-label={t("preview")}
            onLoadedData={() => setReady(true)}
            className="size-full -scale-x-100 object-cover"
          />
          {ready ? null : (
            <p role="status" className="absolute inset-0 grid place-items-center text-paper">
              {t("starting")}
            </p>
          )}
        </div>
      )}
      {problem ? null : (
        <Button type="button" onClick={take} disabled={!ready}>
          {t("take")}
        </Button>
      )}
      <Button type="button" variant="secondary" onClick={onCancel}>
        {t("cancel")}
      </Button>
    </section>
  );
}
