import { useDriverScope } from "@/hooks/useDriverScope";
import { db } from "@/library/powersync/db";
import { expect, useTypedQuery } from "@/library/powersync/typedQuery";
import { driverSeesPay } from "@/utils/driverSeesPay";
import { useMemo } from "react";

type DriverVendorRow = { vendor_uuid: string | null };

/**
 * One driver's `vendor_uuid`, nothing else.
 *
 * Exported apart from the hook so the SQL can be asserted without a renderer.
 * One column rather than `useDriver()`'s whole row: this runs inside every trip
 * card that shows a price, and a card has no business watching a driver's
 * document paths and expiries to decide whether to draw a number.
 */
export function buildDriverVendorQuery(driverUuid: string) {
  return db
    .selectFrom("Drivers")
    .select(["vendor_uuid"])
    .where("id", "=", driverUuid)
    .limit(1);
}

/**
 * Whether the signed-in driver may see money — trip pay, pay rates, tax rate.
 *
 * Only a driver with a vendor does (`Drivers.vendor_uuid` not NULL); see
 * `driverSeesPay`. Read from the local DB like everything else, so it answers
 * offline. Until it can answer — no driver scope yet, the row not loaded — it
 * says "hide", and with no scope it builds no query rather than reading
 * unscoped.
 *
 * The scope check is explicit rather than left to the query coming back empty.
 * The scope is cleared between two drivers on one device, and in that window
 * "nobody" must hide pay whatever the query layer still holds from the driver
 * before.
 */
export function useDriverSeesPay(): boolean {
  const scope = useDriverScope();

  const compiled = useMemo(
    () => (scope ? buildDriverVendorQuery(scope.driverUuid).compile() : null),
    [scope],
  );

  const { data } = useTypedQuery(compiled, expect<DriverVendorRow>());

  return scope !== null && driverSeesPay(data?.[0]?.vendor_uuid);
}
