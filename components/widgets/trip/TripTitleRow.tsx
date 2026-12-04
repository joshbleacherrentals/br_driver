import { typeScale } from "@/constants/theme";
import { useTheme } from "@/hooks/useTheme";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

/**
 * The trip card's heading: bleacher number, then the damage badge, then the pay.
 *
 * The badge and the pay are *siblings* of the title in a wrapping row, never
 * children of its `<Text>`. A `View` nested in a `Text` is laid out as part of
 * the line on iOS but as an inline placeholder on Android, which the line's
 * height ignores — so the date or a wrapped pay pill was drawn underneath the
 * badge there. In a row both platforms agree, and a narrow screen wraps the
 * badge or the pay onto the next line instead of overlapping.
 */
export default function TripTitleRow({
  title,
  damageBadge,
  pay,
}: {
  /** "Bleacher #4", or `null` for a trip with no bleacher yet. */
  title: string | null;
  damageBadge?: React.ReactNode;
  pay?: React.ReactNode;
}) {
  const { theme } = useTheme();

  return (
    <View style={styles.titleRow}>
      {title ? (
        <Text style={[styles.mainTitle, { color: theme.textPrimary }]}>
          {title}
        </Text>
      ) : null}
      {damageBadge}
      {pay}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    marginBottom: 4,
  },
  mainTitle: { ...typeScale.title2, fontWeight: "700" },
});
