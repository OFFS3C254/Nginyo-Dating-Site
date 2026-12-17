import { getRequestConfig } from "next-intl/server";

// English (Kenya) only at launch. Swahili arrives in release 1.2 as a
// translation file, so this stays a single static locale for now.
export const LOCALE = "en-KE";

export default getRequestConfig(async () => ({
  locale: LOCALE,
  timeZone: "Africa/Nairobi",
  messages: (await import("../../messages/en.json")).default,
}));
