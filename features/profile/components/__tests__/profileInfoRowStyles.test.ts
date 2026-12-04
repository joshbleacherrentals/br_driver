/**
 * The label/value rows of the profile cards, and what a long value does to them.
 *
 * The bug this pins: on the Driver Information card a long address ran off the
 * right edge of the card and sat flush against the "Address" label. React
 * Native's `flexShrink` defaults to 0 (unlike the web), so a `Text` in a
 * `space-between` row never shrinks or wraps — it takes its full width and
 * overflows. A Jest render cannot show overflow, so these assert the cause: the
 * value may shrink (and so wrap), wraps right-aligned, and the row keeps a gap so
 * label and value never touch. The label is the one that must not give way.
 */

import { StyleSheet, type TextStyle, type ViewStyle } from "react-native";

import { themes } from "@/constants/theme";
import { profileInfoRowStyles } from "@/features/profile/components/profileInfoRowStyles";

const styles = profileInfoRowStyles(themes.light);
// The row is a View style and the rest are Text styles; the checks below read
// properties from both kinds, so the flattened style is typed as either.
const flat = (key: keyof typeof styles) =>
  StyleSheet.flatten(styles[key]) as TextStyle & ViewStyle;

describe("profileInfoRowStyles", () => {
  it.each(["infoValue", "infoViewOnlyValue"] as const)(
    "lets %s shrink, so a long value wraps instead of running off the card",
    (key) => {
      expect(flat(key).flexShrink).toBeGreaterThanOrEqual(1);
    },
  );

  it.each(["infoValue", "infoViewOnlyValue"] as const)(
    "right-aligns %s, so a wrapped second line sits under the first",
    (key) => {
      expect(flat(key).textAlign).toBe("right");
    },
  );

  it("keeps a gap between the label and the value so they never touch", () => {
    expect(flat("infoRow").gap).toBeGreaterThan(0);
  });

  it("does not let the label give way to a long value", () => {
    expect(flat("infoLabel").flexShrink ?? 0).toBe(0);
  });

  // The look the rows had before: pinned so moving `infoValue` in beside the
  // others cannot quietly change it.
  it("keeps editable values in the primary text colour and view-only in the secondary", () => {
    expect(flat("infoValue").color).toBe(themes.light.textPrimary);
    expect(flat("infoViewOnlyValue").color).toBe(themes.light.textSecondary);
  });

  it("keeps the row a space-between line with a separator under it", () => {
    expect(flat("infoRow")).toMatchObject({
      flexDirection: "row",
      justifyContent: "space-between",
      borderBottomWidth: 1,
    });
  });
});
