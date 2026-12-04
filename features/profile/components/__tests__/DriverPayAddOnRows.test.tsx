/**
 * `DriverPayAddOnRows` — the profile's Deadhead, Setup and Teardown rows, and
 * who they are drawn for.
 *
 * They are the driver's own pay terms, the same money as the Pay Rate rows, so
 * the same vendor rule applies: a driver with no vendor sees none of them. A
 * driver who has a vendor sees what the profile has always shown — a row only
 * when its amount is set and not zero — pinned here so the gate cannot pass by
 * hiding everything.
 */

import React from "react";

import DriverPayAddOnRows from "@/features/profile/components/DriverPayAddOnRows";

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
  // Joined with nothing: adjacent text nodes are one run of text on screen.
  return seen.join("");
}

const DRIVER = {
  deadhead_cents: 150,
  setup_cents: 5_000,
  teardown_cents: 7_500,
  pay_currency: "USD",
  pay_per_unit: "mile",
};

beforeEach(() => {
  mockSeesPay = true;
});

describe("DriverPayAddOnRows for a driver who sees pay", () => {
  it("shows deadhead with its currency and unit", () => {
    const text = allText(render(<DriverPayAddOnRows driver={DRIVER} />));

    expect(text).toContain("Deadhead");
    expect(text).toContain("$1.50 per mile");
  });

  it("uses the Canadian dollar symbol for a CAD driver", () => {
    const text = allText(
      render(
        <DriverPayAddOnRows driver={{ ...DRIVER, pay_currency: "CAD" }} />,
      ),
    );

    expect(text).toContain("C$1.50 per mile");
    expect(text).toContain("C$50.00");
  });

  it("shows deadhead with no unit when the driver has none", () => {
    const text = allText(
      render(<DriverPayAddOnRows driver={{ ...DRIVER, pay_per_unit: null }} />),
    );

    expect(text).toContain("$1.50");
    expect(text).not.toContain("per");
  });

  it("shows setup and teardown amounts", () => {
    const text = allText(render(<DriverPayAddOnRows driver={DRIVER} />));

    expect(text).toContain("Setup");
    expect(text).toContain("$50.00");
    expect(text).toContain("Teardown");
    expect(text).toContain("$75.00");
  });

  it("omits a row whose amount is not set", () => {
    const text = allText(
      render(
        <DriverPayAddOnRows
          driver={{ ...DRIVER, deadhead_cents: null, setup_cents: null }}
        />,
      ),
    );

    expect(text).not.toContain("Deadhead");
    expect(text).not.toContain("Setup");
    expect(text).toContain("Teardown");
  });

  it("omits a row whose amount is zero", () => {
    const text = allText(
      render(
        <DriverPayAddOnRows
          driver={{ ...DRIVER, teardown_cents: 0, setup_cents: 0 }}
        />,
      ),
    );

    expect(text).not.toContain("Setup");
    expect(text).not.toContain("Teardown");
    expect(text).toContain("Deadhead");
  });
});

describe("DriverPayAddOnRows for a driver with no vendor", () => {
  beforeEach(() => {
    mockSeesPay = false;
  });

  it("renders nothing, though all three amounts are set", () => {
    const tree = render(<DriverPayAddOnRows driver={DRIVER} />);

    expect(tree.toJSON()).toBeNull();
  });

  it("renders no deadhead, setup or teardown label", () => {
    const text = allText(render(<DriverPayAddOnRows driver={DRIVER} />));

    expect(text).not.toContain("Deadhead");
    expect(text).not.toContain("Setup");
    expect(text).not.toContain("Teardown");
  });
});
