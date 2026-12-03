/**
 * Whether a driver may see money in the app — trip pay, pay rates, tax rate.
 *
 * Only a driver who works through a vendor does: `Drivers.vendor_uuid` set.
 * NULL means no pay figure anywhere. `undefined` (no driver scope yet, or the
 * row has not loaded) answers the same way, so a driver without a vendor never
 * sees a price flash up while the local read resolves.
 */
export function driverSeesPay(vendorUuid: string | null | undefined): boolean {
  return typeof vendorUuid === "string" && vendorUuid.trim() !== "";
}
