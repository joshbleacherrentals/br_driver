import { ThemeColors, typeScale } from "@/constants/theme";
import { useDriverSeesPay } from "@/hooks/db/useDriverSeesPay";
import type { DriverData, DriverPayRangeData } from "@/hooks/db/useDriver";
import { useThemedStyles } from "@/hooks/useThemedStyles";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  formatPayRangeRate,
  formatPayRangeSpan,
  formatPayRate,
} from "../utils/payRateText";
import { profileInfoRowStyles } from "./profileInfoRowStyles";

/**
 * The profile's Pay Rate rows (one flat, or one per tier) and the Tax Rate row.
 *
 * Drawn only for a driver who sees pay (`useDriverSeesPay`): one with no vendor
 * gets nothing here, not even a "Not set" placeholder, since that would still
 * tell them a rate exists.
 */
export default function DriverPayRateRows({
  driver,
  payRanges,
}: {
  driver: Pick<
    DriverData,
    "pay_rate_cents" | "pay_currency" | "pay_per_unit" | "tax_dec"
  >;
  payRanges: DriverPayRangeData[];
}) {
  const styles = useThemedStyles(makeStyles);
  const seesPay = useDriverSeesPay();

  if (!seesPay) return null;

  return (
    <>
      {payRanges.length === 0 ? (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Pay Rate</Text>
          <Text style={styles.infoViewOnlyValue}>
            {formatPayRate(driver.pay_rate_cents, driver.pay_currency)}
            {driver.pay_per_unit && ` per ${driver.pay_per_unit}`}
          </Text>
        </View>
      ) : (
        payRanges.map((range) => (
          <View style={styles.infoRow} key={range.id}>
            <Text style={styles.infoLabel}>Pay Rate</Text>
            <View style={styles.payRangeValue}>
              <Text style={styles.payRangeRate}>
                {formatPayRangeRate(
                  range,
                  driver.pay_currency,
                  driver.pay_per_unit,
                )}
              </Text>
              <Text style={styles.payRangeSpan}>
                {formatPayRangeSpan(range, driver.pay_per_unit)}
              </Text>
            </View>
          </View>
        ))
      )}

      {driver.tax_dec !== null && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Tax Rate</Text>
          <Text style={styles.infoViewOnlyValue}>{driver.tax_dec}%</Text>
        </View>
      )}
    </>
  );
}

function makeStyles(theme: ThemeColors) {
  return StyleSheet.create({
    ...profileInfoRowStyles(theme),
    payRangeValue: {
      alignItems: "flex-end",
      gap: 2,
    },
    payRangeRate: {
      ...typeScale.subhead,
      color: theme.textPrimary,
      fontWeight: "600",
    },
    payRangeSpan: {
      ...typeScale.footnote,
      color: theme.textSecondary,
      fontWeight: "400",
    },
  });
}
