/**
 * The money words on the trip-history list: a card's pay label and a week
 * header's trip count and total.
 *
 * Kept out of the screen so the vendor rule is one tested function rather than
 * two inline ternaries. A driver with no vendor (`useDriverSeesPay`) gets the
 * trip count and nothing about money.
 */

export const formatPay = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/**
 * The figure on a history card, or `null` for none.
 *
 * Handed-back work (declined, abandoned) shows no figure: it pays nothing, and
 * the week's total does not count it either (see `buildWeekGroups`).
 */
export function tripPayLabel(
  trip: { status: string | null; pay_cents: number | null },
  seesPay: boolean,
): string | null {
  if (!seesPay) return null;
  return trip.status === "completed" && trip.pay_cents
    ? formatPay(trip.pay_cents)
    : null;
}

/** A week header's second line: "3 trips  ·  $750.00", or just "3 trips". */
export function weekSummaryText(
  tripCount: number,
  totalPay: number,
  seesPay: boolean,
): string {
  const trips = `${tripCount} ${tripCount === 1 ? "trip" : "trips"}`;
  return seesPay && totalPay > 0
    ? `${trips}  ·  ${formatPay(totalPay)}`
    : trips;
}
