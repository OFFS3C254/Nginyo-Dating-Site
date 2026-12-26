const TIME_ZONE = "Africa/Nairobi";
const date = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "long",
  year: "numeric",
});
const hour = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  hourCycle: "h23",
});
const kes = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatKes = (amount: number) => kes.format(amount);

/** Reminders go out between 8:00 and 20:00 in Kenya, never at night. */
export function isDaytime(now: Date = new Date()): boolean {
  const h = Number(hour.format(now));
  return h >= 8 && h < 20;
}
