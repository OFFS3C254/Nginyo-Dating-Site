"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Clock, ImagePlus, Trash2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { FormAlert, FormStatus } from "@/components/nginyo/form";
import { cn } from "@/lib/utils";
import { deletePhoto, movePhotoEarlier, uploadPhoto, type PhotoResult } from "@/lib/photos/actions";
import { shrinkPhoto } from "./shrink-photo";

export type OwnPhoto = { id: string; position: number; pending: boolean; url: string };

export function PhotoManager({
  photos,
  min,
  max,
  done,
}: {
  photos: OwnPhoto[];
  min: number;
  max: number;
  /** Where the main button goes once there are enough photos. */
  done: { href: string; label: string };
}) {
  const t = useTranslations("Photos");
  const [uploadState, upload, uploading] = useActionState<PhotoResult, FormData>(uploadPhoto, {});
  const [editState, setEditState] = useState<PhotoResult>({});
  const [editing, startEdit] = useTransition();
  const [, startUpload] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const error = uploadState.error ?? editState.error;
  const notice = uploading ? t("uploading") : (editState.notice ?? uploadState.notice);
  const missing = Math.max(0, min - photos.length);
  const busy = uploading || editing;

  async function onFile(file: File | undefined) {
    if (!file) return;
    const data = new FormData();
    data.set("photo", await shrinkPhoto(file));
    if (fileInput.current) fileInput.current.value = "";
    setEditState({});
    startUpload(() => upload(data));
  }

  function edit(run: () => Promise<PhotoResult>) {
    startEdit(async () => setEditState(await run()));
  }

  return (
    <div className="flex flex-col gap-6">
      <FormAlert>{error}</FormAlert>

      <p className="text-small text-ink-muted">{t("tips")}</p>

      <ul className="grid grid-cols-2 gap-3" aria-label={t("count", { count: photos.length })}>
        {photos.map((photo) => (
          <li key={photo.id} className="flex flex-col gap-2">
            <div className="relative aspect-[3/4] overflow-hidden rounded-card bg-jacaranda-mist">
              {/* Signed, short-lived links to a private bucket: not run through the image optimiser. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={t("photoAlt", { n: photo.position })}
                className="size-full object-cover"
              />
              {photo.position === 1 ? (
                <span className="absolute top-2 left-2 rounded-full bg-surface px-2 py-0.5 text-tiny font-semibold text-ink">
                  {t("main")}
                </span>
              ) : null}
              {photo.pending ? (
                <span className="absolute inset-x-2 bottom-2 flex items-center gap-1 rounded-full bg-marigold px-2 py-0.5 text-tiny font-semibold text-on-marigold">
                  <Clock aria-hidden="true" className="size-3.5" />
                  {t("pending")}
                </span>
              ) : null}
            </div>
            <div className="flex justify-between gap-2">
              <button
                type="button"
                disabled={photo.position === 1 || busy}
                onClick={() => edit(() => movePhotoEarlier(photo.id))}
                aria-label={t("moveEarlier", { n: photo.position })}
                className="flex size-11 items-center justify-center rounded-control text-jacaranda hover:bg-jacaranda-mist disabled:invisible"
              >
                <ArrowLeft aria-hidden="true" className="size-5" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => edit(() => deletePhoto(photo.id))}
                aria-label={t("delete", { n: photo.position })}
                className="flex size-11 items-center justify-center rounded-control text-ink-muted hover:bg-jacaranda-mist disabled:opacity-50"
              >
                <Trash2 aria-hidden="true" className="size-5" />
              </button>
            </div>
          </li>
        ))}

        {photos.length < max ? (
          <li>
            <label
              className={cn(
                "flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-jacaranda bg-surface p-4 text-center font-semibold text-jacaranda has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-jacaranda",
                busy && "pointer-events-none opacity-60",
              )}
            >
              <ImagePlus aria-hidden="true" className="size-8" strokeWidth={1.75} />
              {uploading ? t("uploading") : t("add")}
              <input
                ref={fileInput}
                type="file"
                name="photo"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                disabled={busy}
                onChange={(e) => onFile(e.currentTarget.files?.[0])}
                className="sr-only"
              />
            </label>
          </li>
        ) : null}
      </ul>

      <p className="text-small text-ink-muted">{t("count", { count: photos.length })}</p>
      {photos.some((p) => p.pending) ? (
        <p className="text-small text-ink-muted">{t("pendingHint")}</p>
      ) : null}
      <FormStatus>{notice}</FormStatus>

      {missing > 0 ? (
        <p className="font-semibold">{t("needMore", { count: missing })}</p>
      ) : (
        <Link href={done.href} className={buttonVariants()}>
          {done.label}
        </Link>
      )}
    </div>
  );
}
