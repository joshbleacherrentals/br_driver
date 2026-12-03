import { ThemeColors, typeScale } from "@/constants/theme";
import { StyleSheet } from "react-native";

/**
 * The label/value row every profile card is built from. Shared so the rows in
 * `DriverPayRateRows` cannot drift from the ones left in `ProfileScreen`.
 */
export function profileInfoRowStyles(theme: ThemeColors) {
  return StyleSheet.create({
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    infoLabel: {
      ...typeScale.subhead,
      color: theme.textSecondary,
      fontWeight: "400",
    },
    infoViewOnlyValue: {
      ...typeScale.footnote,
      color: theme.textSecondary,
      fontWeight: "600",
    },
  });
}
