"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireLiveMember } from "@/lib/auth/member";
import { loadDeck } from "@/lib/discovery/deck";
import type { DeckCard } from "@/lib/discovery/types";
import { loadMatchMoment } from "@/lib/matches";
import type { MatchMomentData } from "@/lib/matches/types";
import { pushToMember } from "@/lib/push/send";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { filtersFromForm, filtersSchema } from "@/lib/validation/filters";

export type LikeResult =
  | { status: "liked" }
  | { status: "matched"; match: MatchMomentData | null }
  | { status: "limit"; limit: number }
  | { status: "unavailable" }
  | { status: "error" };

const memberId = z.uuid();

/** Far above what a person can swipe; stops scripts. */
const allowed = async (userId: string) =>
  (await rateLimit(`swipe:user:${userId}`, 300, 10 * 60)).ok;

/** Likes someone. The daily limit and the match are settled in the database. */
export async function sendLike(id: string): Promise<LikeResult> {
  const member = await requireLiveMember();
  const to = memberId.safeParse(id);
  if (!to.success) return { status: "unavailable" };
  if (!(await allowed(member.id))) return { status: "error" };

  const { data, error } = await createSupabaseAdminClient().rpc("send_like", {
    p_from_id: member.id,
    p_to_id: to.data,
  });
  if (error) {
    if (error.code === "NG015") return { status: "limit", limit: Number(error.details) };
    if (error.code === "NG016") return { status: "unavailable" };
    console.error("Sending a like failed:", error.code);
    return { status: "error" };
  }
  if (!data) return { status: "liked" };
  after(() => pushToMember(to.data, "match", data));
  // The like is saved: a photo that can't load must not look like a failed like.
  const match = await loadMatchMoment(member.id, data).catch(() => null);
  return { status: "matched", match };
}

export async function sendPass(id: string): Promise<{ ok: boolean }> {
  const member = await requireLiveMember();
  const to = memberId.safeParse(id);
  if (!to.success || !(await allowed(member.id))) return { ok: false };
  const { error } = await createSupabaseAdminClient().rpc("send_pass", {
    p_from_id: member.id,
    p_to_id: to.data,
  });
  if (error) console.error("Saving a pass failed:", error.code);
  return { ok: !error };
}

/** Takes back the last pass. Premium only, checked in the database. */
export async function undoPass(id: string): Promise<{ ok: boolean }> {
  const member = await requireLiveMember();
  const to = memberId.safeParse(id);
  if (!to.success || !(await allowed(member.id))) return { ok: false };
  const { data, error } = await createSupabaseAdminClient().rpc("undo_pass", {
    p_user_id: member.id,
    p_member_id: to.data,
  });
  if (error) console.error("Undoing a pass failed:", error.code);
  return { ok: data === true };
}

export async function loadMoreCards(exclude: string[]): Promise<DeckCard[] | null> {
  const member = await requireLiveMember();
  const ids = z.array(memberId).max(200).safeParse(exclude);
  if (!ids.success || !(await allowed(member.id))) return null;
  return loadDeck(member.id, ids.data);
}

export type FiltersResult = {
  saved?: boolean;
  formError?: string;
  fieldErrors?: { showMe?: string; age?: string };
};

export async function saveFilters(_prev: FiltersResult, form: FormData): Promise<FiltersResult> {
  const member = await requireLiveMember();
  const t = await getTranslations("Filters.errors");
  const parsed = filtersSchema.safeParse(filtersFromForm(form));
  if (!parsed.success) {
    const fields = new Set(parsed.error.issues.map((issue) => String(issue.path[0])));
    const fieldErrors = {
      showMe: fields.has("showMe") ? t("showMe") : undefined,
      age: fields.has("minAge") || fields.has("maxAge") ? t("age") : undefined,
    };
    return fieldErrors.showMe || fieldErrors.age
      ? { fieldErrors }
      : { formError: t("unavailable") };
  }

  const f = parsed.data;
  const { error } = await createSupabaseAdminClient().rpc("save_filters", {
    p_user_id: member.id,
    p_show_me: f.showMe,
    p_min_age: f.minAge,
    p_max_age: f.maxAge,
    p_all_counties: f.county === "all",
    p_county_code: f.county === "mine" || f.county === "all" ? null! : Number(f.county),
    p_verified_only: false, // everyone shown is approved (migration google_only)
    // Ignored by the database without Premium
    p_max_distance_km: f.maxDistanceKm ?? undefined,
    p_looking_for: f.lookingFor,
    p_active_recently: f.activeRecently,
  });
  if (error) {
    console.error("Saving filters failed:", error.code);
    return { formError: t("unavailable") };
  }
  refresh();
  return { saved: true };
}
