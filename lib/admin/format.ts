const stamp = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Nairobi",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "26 Dec 2026, 14:05", Nairobi time. */
export const formatStamp = (iso: string) => stamp.format(new Date(iso));
