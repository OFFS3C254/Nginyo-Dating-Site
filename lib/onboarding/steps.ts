/**
 * Where a signed-in member belongs. Progress is worked out from what is saved,
 * so a member who leaves comes back to the same step (docs/04, sign-up).
 */
export type MemberStatus = "onboarding" | "active" | "paused" | "suspended" | "banned";

export type MemberProgress = {
  status: MemberStatus | null; // null: no profile yet
  hasDateOfBirth: boolean;
  usablePhotos: number; // approved or waiting for a check
};

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 6;

export type MemberPath =
  "/onboarding/basics" | "/onboarding/photos" | "/onboarding/rules" | "/discover" | "/blocked";

export function nextPath(progress: MemberProgress): MemberPath {
  if (progress.status === "suspended" || progress.status === "banned") return "/blocked";
  if (progress.status === "active" || progress.status === "paused") return "/discover";
  if (progress.status === null || !progress.hasDateOfBirth) return "/onboarding/basics";
  if (progress.usablePhotos < MIN_PHOTOS) return "/onboarding/photos";
  return "/onboarding/rules";
}

const ORDER: MemberPath[] = ["/onboarding/basics", "/onboarding/photos", "/onboarding/rules"];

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
