"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "motion/react";

import { Button, buttonVariants } from "@/components/ui/button";
import { markMatchesSeen } from "@/lib/matches/actions";
import type { MatchMomentData } from "@/lib/matches/types";

/** Where each petal starts, how far it drifts, and when it falls. */
const PETALS = [
  { left: "8%", drift: 30, turn: 160, delay: 0 },
  { left: "22%", drift: -24, turn: -140, delay: 0.18 },
  { left: "37%", drift: 18, turn: 200, delay: 0.06 },
  { left: "52%", drift: -30, turn: -180, delay: 0.26 },
  { left: "66%", drift: 26, turn: 150, delay: 0.1 },
  { left: "80%", drift: -18, turn: -210, delay: 0.22 },
  { left: "92%", drift: -34, turn: 170, delay: 0.04 },
];

/**
 * "It's a match": the two photos slide together and a few jacaranda petals
 * fall once (docs/05). The one animation nobody asked for; skipped with
 * reduced motion.
 */
export function MatchMoment({ match, onClose }: { match: MatchMomentData; onClose: () => void }) {
  const t = useTranslations("Match");
  const dialog = useRef<HTMLDialogElement>(null);
  const still = useReducedMotion();
  const { matchId } = match;

  // A layout effect for the same reason as in Sheet: focus goes back on closing.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    void markMatchesSeen(matchId).catch(() => {}); // it shows again next time
  }, [matchId]);

  const photo = (url: string | null, alt: string, side: -1 | 1) => (
    <motion.div
      initial={still ? false : { x: side * 260, rotate: 0 }}
      animate={{ x: side * -10, rotate: side * 5 }}
      transition={{ duration: still ? 0 : 0.5, ease: "easeOut" }}
      className="aspect-[3/4] w-[42%] max-w-44 overflow-hidden rounded-card border-4 border-surface bg-jacaranda-mist"
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links
        <img src={url} alt={alt} className="size-full object-cover" />
      ) : null}
    </motion.div>
  );

  return (
    <dialog
      ref={dialog}
      aria-labelledby="match-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-x-hidden overflow-y-auto bg-paper text-ink"
    >
      <div className="relative mx-auto flex min-h-full max-w-[480px] flex-col items-center justify-center gap-8 px-4 py-12 text-center">
        {still ? null : (
          <div
            aria-hidden="true"
            data-testid="petals"
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          >
            {PETALS.map((petal, i) => (
              <motion.svg
                key={i}
                viewBox="0 0 16 28"
                initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
                animate={{ y: "100dvh", x: petal.drift, rotate: petal.turn, opacity: 0.6 }}
                transition={{ duration: 1.2, delay: 0.4 + petal.delay, ease: "easeIn" }}
                style={{ left: petal.left }}
                className="absolute top-0 h-7 w-4"
              >
                <ellipse cx="8" cy="14" rx="8" ry="14" fill="var(--jacaranda)" />
              </motion.svg>
            ))}
          </div>
        )}

        <h1 id="match-title" className="font-display text-display font-bold text-flame">
          {t("title")}
        </h1>
        <div className="flex w-full justify-center">
          {photo(match.myPhoto, t("myPhoto"), -1)}
          {photo(match.theirPhoto, t("theirPhoto", { name: match.firstName }), 1)}
        </div>
        <p>{t("body", { name: match.firstName })}</p>
        <div className="flex w-full max-w-80 flex-col gap-3">
          <Link href={`/chats/${matchId}`} onClick={onClose} className={buttonVariants()}>
            {t("sendMessage")}
          </Link>
          <Button variant="secondary" onClick={onClose}>
            {t("keepLooking")}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
