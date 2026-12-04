/**
 * Who gets to see money in the app.
 *
 * Pay is shown only to a driver who works through a vendor. A driver whose
 * `Drivers.vendor_uuid` is NULL sees no pay figure anywhere — not on a trip, not
 * in history, not on the profile. The rule is one function so that every screen
 * asks the same question and cannot drift into answering it differently.
 *
 * The default is to hide. "We have not heard yet" (`undefined`: no driver
 * scope, or the row has not loaded) must read the same as "no vendor", or a
 * driver without one would see a price flash up while the local read resolves.
 */

import { driverSeesPay } from "@/utils/driverSeesPay";

describe("driverSeesPay", () => {
  it("shows pay to a driver who has a vendor", () => {
    expect(driverSeesPay("5b0c2f0e-6a43-4a57-9c52-3f2f6a1d9e11")).toBe(true);
  });

  it("hides pay from a driver whose vendor_uuid is NULL", () => {
    expect(driverSeesPay(null)).toBe(false);
  });

  it("hides pay while the vendor is not known yet", () => {
    expect(driverSeesPay(undefined)).toBe(false);
  });

  // A uuid column cannot hold "", but a blank is still not a vendor and the
  // cost of treating it as one is showing a price to someone who must not see it.
  it("treats a blank vendor_uuid as no vendor", () => {
    expect(driverSeesPay("")).toBe(false);
    expect(driverSeesPay("   ")).toBe(false);
  });
});
