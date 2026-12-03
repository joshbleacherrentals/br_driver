/**
 * The money words on the trip-history list — a card's pay label and a week
 * header's trip count and total.
 *
 * Both are the places history shows a price outside `PayAmount`, so both obey
 * the same vendor rule: a driver with no vendor gets the trip count and nothing
 * about money. The week header still says how many trips there were; only the
 * total goes.
 *
 * What a driver who *does* see pay gets is pinned too, including the rule that
 * handed-back work (declined, abandoned) shows no figure and adds nothing to the
 * total, so the gate cannot pass by hiding everything.
 */

import {
  tripPayLabel,
  weekSummaryText,
} from "@/features/trip-history/utils/historyPayText";

describe("tripPayLabel", () => {
  it("shows the pay of a completed trip to a driver who sees pay", () => {
    expect(tripPayLabel({ status: "completed", pay_cents: 25_000 }, true)).toBe(
      "$250.00",
    );
  });

  it("shows nothing on a completed trip to a driver with no vendor", () => {
    expect(
      tripPayLabel({ status: "completed", pay_cents: 25_000 }, false),
    ).toBeNull();
  });

  it("shows nothing for handed-back work, whoever is looking", () => {
    expect(
      tripPayLabel({ status: "declined", pay_cents: 40_000 }, true),
    ).toBeNull();
    expect(
      tripPayLabel({ status: "abandoned", pay_cents: 30_000 }, true),
    ).toBeNull();
  });

  it("shows nothing for a completed trip with no pay figure", () => {
    expect(
      tripPayLabel({ status: "completed", pay_cents: null }, true),
    ).toBeNull();
    expect(
      tripPayLabel({ status: "completed", pay_cents: 0 }, true),
    ).toBeNull();
  });
});

describe("weekSummaryText", () => {
  it("counts the trips and shows the week's total to a driver who sees pay", () => {
    expect(weekSummaryText(3, 75_000, true)).toBe("3 trips  ·  $750.00");
  });

  it("says 'trip' for exactly one", () => {
    expect(weekSummaryText(1, 25_000, true)).toBe("1 trip  ·  $250.00");
  });

  it("drops the total for a driver with no vendor but keeps the count", () => {
    expect(weekSummaryText(3, 75_000, false)).toBe("3 trips");
    expect(weekSummaryText(1, 25_000, false)).toBe("1 trip");
  });

  it("shows no total for a week that paid nothing", () => {
    expect(weekSummaryText(2, 0, true)).toBe("2 trips");
  });
});
