import type { DriverPayRangeData } from "@/hooks/db/useDriver";

/** `CAD` → `C$`; everything else, including no currency, is `$`. */
export const currencySymbol = (currency: string | null) =>
  currency === "CAD" ? "C$" : "$";

/** An amount in cents with its currency symbol, or "Not set". */
export const formatMoneyWithCurrency = (
  cents: number | null,
  currency: string | null,
) =>
  cents === null
    ? "Not set"
    : `${currencySymbol(currency)}${(cents / 100).toFixed(2)}`;

/** A flat pay rate in cents, or "Not set". */
export const formatPayRate = formatMoneyWithCurrency;

/** A deadhead amount with its unit: "$1.50 per mile", or "Not set". */
export function formatDeadhead(
  cents: number | null,
  currency: string | null,
  unit: string | null,
): string {
  if (cents === null) return "Not set";
  const value = formatMoneyWithCurrency(cents, currency);
  return unit ? `${value} per ${unit}` : value;
}

/** A tier's rate without trailing zeros: 1.5 → "1.5", 2 → "2". */
const formatRateValue = (rate: number | null) =>
  rate === null ? "0" : parseFloat(rate.toFixed(2)).toString();

/** A tier's distance span: "0 - 100 mile", or "over 100 mile" for the last. */
export function formatPayRangeSpan(
  range: DriverPayRangeData,
  unit: string | null,
): string {
  const span =
    range.max_value !== null
      ? `${range.min_value} - ${range.max_value}`
      : `over ${range.min_value}`;
  return [span, unit].filter(Boolean).join(" ");
}

/** A tier's rate with its unit: "$1.5 per mile". */
export function formatPayRangeRate(
  range: DriverPayRangeData,
  currency: string | null,
  unit: string | null,
): string {
  const rateText = `${currencySymbol(currency)}${formatRateValue(range.rate)}`;
  return unit ? `${rateText} per ${unit}` : rateText;
}
