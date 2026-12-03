import type { DriverData } from "@/hooks/db/useDriver";
import { useDriverSeesPay } from "@/hooks/db/useDriverSeesPay";
import { useThemedStyles } from "@/hooks/useThemedStyles";
import React from "react";
import { Text, View } from "react-native";
import { formatDeadhead, formatMoneyWithCurrency } from "../utils/payRateText";
import { profileInfoRowStyles } from "./profileInfoRowStyles";

/**
 * The profile's Deadhead, Setup and Teardown rows — each shown only when its
 * amount is set and not zero.
 *
 * These are pay terms like the rates in `DriverPayRateRows`, so they follow the
 * same rule: drawn only for a driver who sees pay (`useDriverSeesPay`), and for
 * one with no vendor, nothing at all.
 */
export default function DriverPayAddOnRows({
  driver,
}: {
  driver: Pick<
    DriverData,
    | "deadhead_cents"
    | "setup_cents"
    | "teardown_cents"
    | "pay_currency"
    | "pay_per_unit"
  >;
}) {
  const styles = useThemedStyles(profileInfoRowStyles);
  const seesPay = useDriverSeesPay();

  if (!seesPay) return null;

  const hasAmount = (cents: number | null) => cents !== null && cents !== 0;

  return (
    <>
      {hasAmount(driver.deadhead_cents) && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Deadhead</Text>
          <Text style={styles.infoViewOnlyValue}>
            {formatDeadhead(
              driver.deadhead_cents,
              driver.pay_currency,
              driver.pay_per_unit,
            )}
          </Text>
        </View>
      )}

      {hasAmount(driver.setup_cents) && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Setup</Text>
          <Text style={styles.infoViewOnlyValue}>
            {formatMoneyWithCurrency(driver.setup_cents, driver.pay_currency)}
          </Text>
        </View>
      )}

      {hasAmount(driver.teardown_cents) && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Teardown</Text>
          <Text style={styles.infoViewOnlyValue}>
            {formatMoneyWithCurrency(
              driver.teardown_cents,
              driver.pay_currency,
            )}
          </Text>
        </View>
      )}
    </>
  );
}
