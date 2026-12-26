import "server-only";

import { optionalEnv, requireEnv } from "@/lib/server-env";

/** The button shows only once the Google keys are set. */
export const googleIsOn = () => Boolean(optionalEnv("GOOGLE_CLIENT_ID"));

/** Where Google sends people back to. Built from our own address, never from the request. */
export const callbackUrl = () =>
  `${requireEnv("NEXT_PUBLIC_SITE_URL").replace(/\/$/, "")}/auth/callback`;
