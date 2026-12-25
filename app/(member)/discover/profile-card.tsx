"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";

import { SealButton } from "@/components/nginyo/seal-button";
import type { DeckCard } from "@/lib/discovery/types";
import { cn } from "@/lib/utils";

export type Decision = "like" | "pass";
export type CardHandle = { leave: (decision: Decision) => Promise<void> };

/** Let go past this share of the card's width and it goes (docs/05). */
const DECIDE_AT = 0.3;
const MAX_TILT = 8;

/**
 * One member in the deck: full-bleed photo, dots, name on the scrim. It
 * follows the finger; the Like and Pass buttons call leave() for the same
 * movement. With reduced motion it fades instead.
 */
export function ProfileCard({
  card,
  active,
  onDecide,
  ref,
}: {
  card: DeckCard;
  /** The card on top. The one behind is only there to be ready. */
  active: boolean;
  onDecide: (decision: Decision) => void;
  ref?: Ref<CardHandle>;
}) {
  const t = useTranslations("Discover");
  const view = useTranslations("ProfileView");
  const reducedMotion = useReducedMotion();
  const [photo, setPhoto] = useState(0);
  const element = useRef<HTMLElement>(null);
  const dragged = useRef(false);
  const x = useMotionValue(0);
  const opacity = useMotionValue(1);
  const rotate = useTransform(x, [-360, 0, 360], [-MAX_TILT, 0, MAX_TILT]);

  useImperativeHandle(ref, () => ({
    async leave(decision) {
      if (reducedMotion) {
        await animate(opacity, 0, { duration: 0.15 });
      } else {
        const direction = decision === "like" ? 1 : -1;
        await animate(x, direction * (window.innerWidth + 80), { duration: 0.25, ease: "easeOut" });
      }
    },
  }));

  const count = card.photos.length;
  const step = (by: number) => {
    if (dragged.current) return; // the end of a swipe, not a tap
    setPhoto((n) => Math.min(Math.max(n + by, 0), count - 1));
  };

  return (
    <motion.article
      ref={element}
      aria-labelledby={active ? `card-${card.id}` : undefined}
      aria-hidden={active ? undefined : true}
      inert={!active}
      drag={active ? "x" : false}
      dragMomentum={false}
      onPointerDownCapture={() => {
        dragged.current = false;
      }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(_event, info) => {
        const width = element.current?.offsetWidth ?? 360;
        if (Math.abs(info.offset.x) > width * DECIDE_AT) {
          onDecide(info.offset.x > 0 ? "like" : "pass");
        } else {
          animate(x, 0, { type: "spring", stiffness: 500, damping: 40 });
        }
      }}
      style={{ x, rotate, opacity }}
      className={cn(
        "absolute inset-0 overflow-hidden rounded-card bg-jacaranda-mist select-none",
        active ? "z-10 cursor-grab shadow-card active:cursor-grabbing" : "z-0",
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links */}
      <img
        src={card.photos[photo]}
        alt={view("photoAlt", { name: card.firstName, n: photo + 1 })}
        draggable={false}
        className="size-full object-cover"
      />

      {count > 1 ? (
        <>
          <div aria-hidden="true" className="absolute inset-x-4 top-3 flex gap-1">
            {card.photos.map((url, i) => (
              <span
                key={url}
                className={cn(
                  "h-[3px] flex-1 rounded-full bg-[#FFFFFF] shadow-[0_0_2px_rgb(34_24_46/0.6)]",
                  i !== photo && "opacity-50",
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={photo === 0}
            aria-label={t("previousPhoto")}
            className="absolute inset-y-0 left-0 w-2/5 rounded-card focus-visible:outline-offset-[-4px]"
          />
          <button
            type="button"
            onClick={() => step(1)}
            disabled={photo === count - 1}
            aria-label={t("nextPhoto")}
            className="absolute inset-y-0 right-0 w-2/5 rounded-card focus-visible:outline-offset-[-4px]"
          />
        </>
      ) : null}

      {/* Photo scrim: the one gradient the design allows (docs/05) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-b from-[rgb(34_24_46/0)] to-[rgb(34_24_46/0.78)] px-5 pt-16 pb-4 text-[#FFFFFF]">
        <div className="flex items-center gap-1">
          <h2 id={`card-${card.id}`} className="min-w-0 font-display text-h1 font-bold">
            <Link
              href={`/u/${card.id}`}
              draggable={false}
              onClick={(event) => {
                if (dragged.current) event.preventDefault();
              }}
              className="pointer-events-auto flex min-h-11 items-center rounded-control focus-visible:outline-[#FFFFFF]"
            >
              {view("nameAge", { name: card.firstName, age: card.age })}
            </Link>
          </h2>
          {card.isVerified ? (
            <span className="pointer-events-auto">
              <SealButton />
            </span>
          ) : null}
        </div>
        <p className="text-small">
          {view("place", { town: card.town, county: card.county })}
          {card.distanceKm === null
            ? null
            : ` · ${card.distanceKm < 2 ? view("nearby") : view("distance", { km: card.distanceKm })}`}
        </p>
      </div>
    </motion.article>
  );
}
