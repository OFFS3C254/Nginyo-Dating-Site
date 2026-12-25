"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Heart, X } from "lucide-react";

import { EmptyState } from "@/components/nginyo/empty-state";
import { MatchMoment } from "@/components/nginyo/match-moment";
import { Sheet } from "@/components/nginyo/sheet";
import { Button } from "@/components/ui/button";
import { DECK_SIZE, DECK_STALE_MS, type DeckCard } from "@/lib/discovery/types";
import type { MatchMomentData } from "@/lib/matches/types";
import { loadMoreCards, sendLike, sendPass } from "./actions";
import { ProfileCard, type CardHandle, type Decision } from "./profile-card";

/**
 * The Discover card deck. A card leaves as soon as it is swiped; if the
 * server then refuses (no likes left, no connection) it comes back on top.
 */
export function Deck({
  initialCards,
  newMatch,
  changeFilters,
}: {
  initialCards: DeckCard[];
  /** A match made while the member was away, to celebrate once. */
  newMatch: MatchMomentData | null;
  changeFilters: ReactNode;
}) {
  const t = useTranslations("Discover");
  const router = useRouter();
  const [source, setSource] = useState(initialCards);
  const [cards, setCards] = useState(initialCards);
  const [gone, setGone] = useState<string[]>([]);
  const [exhausted, setExhausted] = useState(initialCards.length < DECK_SIZE);
  const [toast, setToast] = useState<string | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  const [match, setMatch] = useState(newMatch);
  const top = useRef<CardHandle>(null);
  const deciding = useRef(false);
  const loading = useRef(false);

  // The server sent a fresh deck (coming back to this page, or a refresh).
  if (source !== initialCards) {
    setSource(initialCards);
    setCards(initialCards);
    setExhausted(initialCards.length < DECK_SIZE);
    if (newMatch) setMatch(newMatch);
  }

  const visible = cards.filter((card) => !gone.includes(card.id));
  const current = visible.at(0);

  // Photo links run out, so a deck left open in the background is refreshed.
  useEffect(() => {
    const loadedAt = Date.now();
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - loadedAt > DECK_STALE_MS) {
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [source, router]);

  async function loadMore(held: string[]) {
    if (loading.current) return;
    loading.current = true;
    const more = await loadMoreCards(held.slice(-200)).catch(() => null);
    loading.current = false;
    if (!more) return; // tried again after the next card
    setCards((before) => [
      ...before,
      ...more.filter((card) => !before.some((b) => b.id === card.id)),
    ]);
    if (more.length < DECK_SIZE) setExhausted(true);
  }

  async function decide(decision: Decision) {
    if (!current || deciding.current) return;
    deciding.current = true;
    const card = current;
    const left = visible.slice(1);
    setToast(null);
    await top.current?.leave(decision);
    setGone((ids) => [...ids, card.id]);
    deciding.current = false;
    if (left.length <= 3 && !exhausted) {
      void loadMore([...gone, card.id, ...left.map((c) => c.id)]);
    }

    const bringBack = () => setGone((ids) => ids.filter((id) => id !== card.id));
    if (decision === "pass") {
      const result = await sendPass(card.id).catch(() => ({ ok: false }));
      if (!result.ok) {
        bringBack();
        setToast(t("failed"));
      }
      return;
    }

    const result = await sendLike(card.id).catch(() => ({ status: "error" as const }));
    if (result.status === "matched") {
      if (result.match) setMatch(result.match);
      else setToast(t("matchedPlain", { name: card.firstName }));
    } else if (result.status === "limit") {
      bringBack();
      setLimit(result.limit);
    } else if (result.status === "unavailable") {
      setToast(t("unavailable", { name: card.firstName }));
    } else if (result.status === "error") {
      bringBack();
      setToast(t("failed"));
    }
  }

  return (
    <>
      {current ? (
        <div className="flex flex-1 flex-col gap-5">
          <div className="relative max-h-[640px] min-h-[340px] flex-1">
            {visible.slice(0, 2).map((card, i) => (
              <ProfileCard
                key={card.id}
                ref={i === 0 ? top : undefined}
                card={card}
                active={i === 0}
                onDecide={decide}
              />
            ))}
          </div>
          <div className="flex justify-center gap-10">
            <button
              type="button"
              onClick={() => decide("pass")}
              aria-label={t("pass", { name: current.firstName })}
              className="grid size-16 place-items-center rounded-full border border-line bg-surface text-ink active:bg-jacaranda-mist"
            >
              <X aria-hidden="true" className="size-[26px]" strokeWidth={2.25} />
            </button>
            <button
              type="button"
              onClick={() => decide("like")}
              aria-label={t("like", { name: current.firstName })}
              className="grid size-16 place-items-center rounded-full bg-flame text-[#FFFFFF] active:bg-flame/85"
            >
              <Heart aria-hidden="true" className="size-7" fill="currentColor" strokeWidth={0} />
            </button>
          </div>
        </div>
      ) : exhausted ? (
        <EmptyState title={t("emptyTitle")} body={t("emptyBody")} action={changeFilters} />
      ) : (
        <div className="flex-1" aria-busy="true" />
      )}

      {/* Says who is next, since the card changes without the focus moving */}
      <p role="status" className="sr-only">
        {current && gone.length > 0
          ? t("nowShowing", { name: current.firstName, age: current.age })
          : null}
      </p>
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-[480px] px-4"
      >
        {toast ? (
          <p className="animate-in rounded-control bg-ink px-4 py-3 text-paper duration-200 fade-in slide-in-from-bottom-2">
            {toast}
          </p>
        ) : null}
      </div>

      {limit !== null ? (
        <Sheet title={t("limitTitle")} onClose={() => setLimit(null)}>
          <p>{t("limitBody", { limit })}</p>
          <Button onClick={() => setLimit(null)}>{t("limitClose")}</Button>
        </Sheet>
      ) : null}
      {match ? <MatchMoment match={match} onClose={() => setMatch(null)} /> : null}
    </>
  );
}
