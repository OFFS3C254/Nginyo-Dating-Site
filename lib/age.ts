/**
 * Dates of birth are plain calendar dates ("YYYY-MM-DD") and ages are worked
 * out against today's date in Nairobi, matching the database
 * (public.nairobi_today and guard_date_of_birth).
 */

export const ADULT_AGE = 18;

export type CalendarDate = { year: number; month: number; day: number };

export function parseCalendarDate(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function toIsoDate({ year, month, day }: CalendarDate): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Today's date in Kenya. */
export function nairobiToday(now: Date = new Date()): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: part("year"), month: part("month"), day: part("day") };
}

/**
 * The date someone born on `dob` turns `years` old. Someone born on 29
 * February has their birthday on 28 February in other years, as in Postgres
 * ('2008-02-29'::date + interval '18 years' = 2026-02-28).
 */
export function birthdayAt(dob: CalendarDate, years: number): CalendarDate {
  const year = dob.year + years;
  const lastDay = new Date(Date.UTC(year, dob.month, 0)).getUTCDate();
  return { year, month: dob.month, day: Math.min(dob.day, lastDay) };
}

function compare(a: CalendarDate, b: CalendarDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

/** Whole years old on `today`. */
export function ageOn(dob: CalendarDate, today: CalendarDate): number {
  let age = today.year - dob.year;
  if (compare(birthdayAt(dob, age), today) > 0) age -= 1;
  return age;
}

export function isAdult(dob: CalendarDate, today: CalendarDate = nairobiToday()): boolean {
  return compare(birthdayAt(dob, ADULT_AGE), today) <= 0;
}
