/**
 * `DriverPayRateRows` — the profile's Pay Rate and Tax Rate rows, and who they
 * are drawn for.
 *
 * These are the driver's own rates, so the vendor rule applies: a driver with no
 * vendor sees neither the pay rate (flat or tiered) nor the tax rate, and the
 * component renders nothing rather than a row of "Not set" that would still
 * tell them a rate exists. A driver who has a vendor sees exactly what the
 * profile has always shown, pinned here so the gate cannot pass by hiding
 * everything.
 */

import React from "react";

import DriverPayRateRows from "@/features/profile/components/DriverPayRateRows";

jest.mock("@/hooks/useTheme", () => ({
  __esModule: true,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useTheme: () => ({ theme: require("@/constants/theme").themes.light }),
}));

jest.mock("@/hooks/useThemedStyles", () => ({
  __esModule: true,
  useThemedStyles: (make: (theme: unknown) => unknown) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    make(require("@/constants/theme").themes.light),
}));

let mockSeesPay = true;
jest.mock("@/hooks/db/useDriverSeesPay", () => ({
  __esModule: true,
  useDriverSeesPay: () => mockSeesPay,
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestRenderer = require("react-test-renderer") as {
  act: (callback: () => void) => void;
  create: (element: React.ReactElement) => { toJSON: () => unknown };
};

type Rendered = ReturnType<typeof TestRenderer.create>;

function render(node: React.ReactElement): Rendered {
  let tree!: Rendered;
  TestRenderer.act(() => {
    tree = TestRenderer.create(node);
  });
  return tree;
}

function allText(tree: Rendered): string {
  const seen: string[] = [];
  const walk = (node: unknown): void => {
    if (typeof node === "string") {
      seen.push(node);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node && typeof node === "object") {
      walk((node as { children?: unknown }).children);
    }
  };
  walk(tree.toJSON());
  // Joined with nothing: adjacent text nodes (`14.975` then `%`) are one run of
  // text on screen, and a separator would invent a space the driver never sees.
  return seen.join("");
}

const FLAT_DRIVER = {
  pay_rate_cents: 2_500,
  pay_currency: "USD",
  pay_per_unit: "mile",
  tax_dec: 14.975,
};

const RANGES = [
  { id: "r-1", driver_uuid: "d-1", min_value: 0, max_value: 100, rate: 1.5 },
  {
    id: "r-2",
    driver_uuid: "d-1",
    min_value: 100,
    max_value: null,
    rate: 1.25,
  },
];

beforeEach(() => {
  mockSeesPay = true;
});

describe("DriverPayRateRows for a driver who sees pay", () => {
  it("shows a flat pay rate with its currency and unit", () => {
    const text = allText(
      render(<DriverPayRateRows driver={FLAT_DRIVER} payRanges={[]} />),
    );

    expect(text).toContain("Pay Rate");
    expect(text).toContain("$25.00");
    expect(text).toContain("per mile");
  });

  it("says 'Not set' for a flat rate that has no amount yet", () => {
    const text = allText(
      render(
        <DriverPayRateRows
          driver={{ ...FLAT_DRIVER, pay_rate_cents: null }}
          payRanges={[]}
        />,
      ),
    );

    expect(text).toContain("Not set");
  });

  it("shows one Pay Rate row per tier when the driver has ranges", () => {
    const text = allText(
      render(<DriverPayRateRows driver={FLAT_DRIVER} payRanges={RANGES} />),
    );

    expect(text.match(/Pay Rate/g)).toHaveLength(2);
    expect(text).toContain("$1.5 per mile");
    expect(text).toContain("0 - 100 mile");
    expect(text).toContain("over 100 mile");
  });

  it("shows the tax rate", () => {
    const text = allText(
      render(<DriverPayRateRows driver={FLAT_DRIVER} payRanges={[]} />),
    );

    expect(text).toContain("Tax Rate");
    expect(text).toContain("14.975%");
  });

  it("shows no tax row when the driver has no tax rate", () => {
    const text = allText(
      render(
        <DriverPayRateRows
          driver={{ ...FLAT_DRIVER, tax_dec: null }}
          payRanges={[]}
        />,
      ),
    );

    expect(text).not.toContain("Tax Rate");
  });
});

describe("DriverPayRateRows for a driver with no vendor", () => {
  beforeEach(() => {
    mockSeesPay = false;
  });

  it("renders nothing for a flat rate and a tax rate", () => {
    const tree = render(
      <DriverPayRateRows driver={FLAT_DRIVER} payRanges={[]} />,
    );

    expect(tree.toJSON()).toBeNull();
  });

  it("renders nothing for tiered pay ranges", () => {
    const tree = render(
      <DriverPayRateRows driver={FLAT_DRIVER} payRanges={RANGES} />,
    );

    expect(tree.toJSON()).toBeNull();
  });

  it("renders no 'Not set' placeholder either", () => {
    const tree = render(
      <DriverPayRateRows
        driver={{ ...FLAT_DRIVER, pay_rate_cents: null, tax_dec: null }}
        payRanges={[]}
      />,
    );

    expect(tree.toJSON()).toBeNull();
  });
});
