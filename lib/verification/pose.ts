import { keyedHash } from "@/lib/hash";

/**
 * What to do in the second selfie. A picture found online won't have it, so
 * staff can tell that a real person took this one just now.
 */
export const POSES = [
  "two_fingers",
  "three_fingers",
  "open_palm",
  "thumb_up",
  "hand_on_head",
] as const;
export type Pose = (typeof POSES)[number];

/**
 * The pose for a member's next try. The server works it out again when the
 * selfie arrives, so the browser can't choose an easier one.
 */
export function poseFor(userId: string, triesSoFar: number, secret: string): Pose {
  const hash = keyedHash(`pose:${userId}:${triesSoFar}`, secret);
  return POSES[parseInt(hash.slice(0, 8), 16) % POSES.length];
}
