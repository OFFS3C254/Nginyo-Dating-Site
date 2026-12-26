/**
 * Where a signed-in member belongs. Progress is worked out from what is saved,
 * so a member who leaves comes back to the same step (docs/04, sign-up).
 */
export type MemberStatus = "onboarding" | "active" | "paused" | "suspended" | "banned";

export type MemberProgress = {
  hasPhone: boolean; // false: came from Google and hasn't confirmed a number yet
  status: MemberStatus | null; // null: no profile yet
  deleted: boolean; // asked to delete; can restore within 30 days
  hasDateOfBirth: boolean;
  usablePhotos: number; // approved or waiting for a check
};

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 6;

export type MemberPath =
  | "/signup/phone"
  | "/onboarding/basics"
  | "/onboarding/photos"
  | "/onboarding/rules"
  | "/discover"
  | "/restore"
  | "/blocked";

export function nextPath(progress: MemberProgress): MemberPath {
  if (progress.status === "suspended" || progress.status === "banned") return "/blocked";
  // Bans and under-18 blocks go by phone number, so nobody gets past this
  if (!progress.hasPhone) return "/signup/phone";
  if (progress.deleted) return "/restore";
  if (progress.status === "active" || progress.status === "paused") return "/discover";
  if (progress.status === null || !progress.hasDateOfBirth) return "/onboarding/basics";
  if (progress.usablePhotos < MIN_PHOTOS) return "/onboarding/photos";
  return "/onboarding/rules";
}

const ORDER: MemberPath[] = ["/onboarding/basics", "/onboarding/photos", "/onboarding/rules"];

/** The member app (Discover, profile, settings, verify) is open to these. */
export const LIVE: MemberPath = "/discover";

/**
 * Whether a member on `current` may open `wanted`: earlier onboarding steps
 * stay open (to go back), later ones don't until the earlier ones are done.
 */
export function canOpen(current: MemberPath, wanted: MemberPath): boolean {
  if (current === wanted) return true;
  const a = ORDER.indexOf(current);
  const b = ORDER.indexOf(wanted);
  return a !== -1 && b !== -1 && b <= a;
}
