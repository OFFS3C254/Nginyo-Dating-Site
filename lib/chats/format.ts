/** Chat times, always on Kenyan time so the server and the phone agree. */
const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", ...options });

const time = formatter({ hour: "2-digit", minute: "2-digit" });
const day = formatter({ day: "numeric", month: "long", year: "numeric" });
const shortDay = formatter({ day: "numeric", month: "short" });

export const formatTime = (iso: string) => time.format(new Date(iso));
export const formatDay = (iso: string) => day.format(new Date(iso));

/** For the chat list: the time today, the date before that. */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  return day.format(at) === day.format(now) ? time.format(at) : shortDay.format(at);
}
