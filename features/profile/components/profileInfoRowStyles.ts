import { ThemeColors, typeScale } from "@/constants/theme";
import { StyleSheet } from "react-native";

/**
 * The label/value row every profile card is built from. Shared so the rows in
 * `DriverPayRateRows` cannot drift from the ones left in `ProfileScreen`.
 *
 * A long value (an address) has to wrap, not run off the card. React Native's
 * `flexShrink` defaults to 0, so a value `Text` never shrinks on its own: it
 * takes its full width, overflows, and sits flush against the label. Hence the
 * values may shrink (`flexShrink: 1`) and wrap right-aligned, the row keeps a
 * `gap` so label and value never touch, and the label is left alone — it is the
 * value that gives way.
 */
export function profileInfoRowStyles(theme: ThemeColors) {
  return StyleSheet.create({
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    infoLabel: {
      ...typeScale.subhead,
      color: theme.textSecondary,
      fontWeight: "400",
    },
    infoValue: {
      ...typeScale.footnote,
      color: theme.textPrimary,
      fontWeight: "600",
      flexShrink: 1,
      textAlign: "right",
    },
    infoViewOnlyValue: {
      ...typeScale.footnote,
      color: theme.textSecondary,
      fontWeight: "600",
      flexShrink: 1,
      textAlign: "right",
    },
  });
}
