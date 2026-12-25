"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";

import { EmptyState } from "@/components/nginyo/empty-state";
import { FormAlert } from "@/components/nginyo/form";
import { MatchMoment } from "@/components/nginyo/match-moment";
import { VerifiedSeal } from "@/components/nginyo/verified-seal";
import type { Liker } from "@/lib/matches";
import type { MatchMomentData } from "@/lib/matches/types";
import { sendLike } from "../discover/actions";

/** Premium: who likes you, and liking them back in one tap. */
export function Likers({ people }: { people: Liker[] }) {
  const t = useTranslations("Likes");
  const seal = useTranslations("Seal");
  const [answered, setAnswered] = useState<string[]>([]);
  const [match, setMatch] = useState<MatchMomentData | null>(null);
  const [error, setError] = useState<string>();
  const waiting = people.filter((p) => !answered.includes(p.id));

  async function likeBack(person: Liker) {
    setError(undefined);
    setAnswered((ids) => [...ids, person.id]);
    const result = await sendLike(person.id).catch(() => ({ status: "error" as const }));
    if (result.status === "matched") setMatch(result.match);
    else if (result.status === "unavailable") {
      setError(t("unavailable", { name: person.firstName }));
    } else if (result.status !== "liked") {
      setAnswered((ids) => ids.filter((id) => id !== person.id));
      setError(t("failed"));
    }
  }

  return (
    <>
      <FormAlert>{error}</FormAlert>
      {waiting.length === 0 ? (
        <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />
      ) : (
        <div className="flex flex-col gap-4 pt-4">
          <h2 className="font-display text-h2 font-semibold">
            {t("count", { count: waiting.length })}
          </h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5">
            {waiting.map((p) => (
              <li key={p.id} className="relative">
                <Link href={`/u/${p.id}`} className="flex flex-col gap-1 rounded-card">
                  <span className="mb-1 block aspect-[3/4] overflow-hidden rounded-card bg-jacaranda-mist">
                    {p.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links
                      <img src={p.photo} alt="" className="size-full object-cover" />
                    ) : null}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="truncate font-semibold">
                      {p.firstName}, {p.age}
                    </span>
                    {p.isVerified ? (
                      <VerifiedSeal label={seal("label")} className="size-4" />
                    ) : null}
                  </span>
                  <span className="truncate text-small text-ink-muted">{p.town}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => likeBack(p)}
                  aria-label={t("likeBack", { name: p.firstName })}
                  className="absolute right-2 bottom-[4.25rem] grid size-12 place-items-center rounded-full bg-flame text-[#FFFFFF] active:bg-flame/85"
                >
                  <Heart
                    aria-hidden="true"
                    className="size-6"
                    fill="currentColor"
                    strokeWidth={0}
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {match ? <MatchMoment match={match} onClose={() => setMatch(null)} /> : null}
    </>
  );
}
