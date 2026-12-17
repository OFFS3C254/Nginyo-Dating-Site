/**
 * Price per day in whole shillings, rounded to the nearest shilling.
 * Used on plan cards ("KES 21 a day"). Prices themselves always come from
 * the `plans` table, never from code.
 */
export function pricePerDay(priceKes: number, durationDays: number): number {
  if (!Number.isFinite(priceKes) || priceKes < 0) {
    throw new RangeError("priceKes must be a non-negative number");
  }
  if (!Number.isInteger(durationDays) || durationDays <= 0) {
    throw new RangeError("durationDays must be a positive whole number");
  }
  return Math.round(priceKes / durationDays);
}
