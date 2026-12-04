/**
 * `PayAmount` — the pay pill, and who it is drawn for.
 *
 * It is the single place a work tracker's price reaches the screen (the live
 * trip card and the finished-trip detail both render it), so the vendor rule is
 * enforced here once rather than at each caller. A driver with no vendor gets
 * nothing: not the figure, and not the receipt button that would open the
 * breakdown behind it — the line items are the same money in finer print.
 *
 * What it does for a driver who *does* see pay is pinned too, so the gate cannot
 * pass by simply never rendering.
 */

import React from "react";

import { PayAmount } from "@/components/widgets/payBreakdown";
import type { WorkTrackerLineItem } from "@/hooks/db/useWorkTrackerLineItems";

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

jest.mock("@expo/vector-icons", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ReactModule = require("react");
  return {
    __esModule: true,
    Ionicons: (props: Record<string, unknown>) =>
      ReactModule.createElement("Icon", props),
  };
});

let mockSeesPay = true;
jest.mock("@/hooks/db/useDriverSeesPay", () => ({
  __esModule: true,
  useDriverSeesPay: () => mockSeesPay,
}));

let mockLiveLineItems: WorkTrackerLineItem[] = [];
jest.mock("@/hooks/db/useWorkTrackerLineItems", () => ({
  __esModule: true,
  useWorkTrackerLineItems: () => ({
    lineItems: mockLiveLineItems,
    totalCents: 0,
    isLoading: false,
  }),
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
  return seen.join(" ");
}

const FUEL: WorkTrackerLineItem = {
  id: "li-1",
  work_tracker_uuid: "wt-1",
  type: "mileage",
  qty_decimal: 100,
  unit_amt_cents: 250,
  description: null,
  is_automatically_managed: 0,
  created_at: "2026-12-01T00:00:00Z",
};

beforeEach(() => {
  mockSeesPay = true;
  mockLiveLineItems = [];
});

describe("PayAmount for a driver who sees pay", () => {
  it("shows the amount as plain text when there is no breakdown", () => {
    const tree = render(<PayAmount workTrackerId="wt-1" payCents={25_000} />);

    expect(allText(tree)).toContain("$250.00");
  });

  it("shows the amount as a tappable pill when there is a breakdown", () => {
    mockLiveLineItems = [FUEL];

    const tree = render(<PayAmount workTrackerId="wt-1" payCents={25_000} />);

    expect(allText(tree)).toContain("$250.00");
    expect(JSON.stringify(tree.toJSON())).toContain("View pay breakdown");
  });
});

describe("PayAmount for a driver with no vendor", () => {
  beforeEach(() => {
    mockSeesPay = false;
  });

  it("renders nothing for a trip that has a pay figure", () => {
    const tree = render(<PayAmount workTrackerId="wt-1" payCents={25_000} />);

    expect(tree.toJSON()).toBeNull();
  });

  it("renders no pill and no breakdown button for a trip with line items", () => {
    mockLiveLineItems = [FUEL];

    const tree = render(<PayAmount workTrackerId="wt-1" payCents={25_000} />);

    expect(tree.toJSON()).toBeNull();
  });

  // A finished trip hands its snapshot of line items down as a prop; the gate
  // must not depend on where the numbers came from.
  it("renders nothing for a finished trip's snapshot of line items", () => {
    const tree = render(
      <PayAmount workTrackerId="wt-1" payCents={25_000} lineItems={[FUEL]} />,
    );

    expect(tree.toJSON()).toBeNull();
  });

  it("renders nothing when the figure would have come from the line items alone", () => {
    mockLiveLineItems = [FUEL];

    const tree = render(<PayAmount workTrackerId="wt-1" payCents={null} />);

    expect(tree.toJSON()).toBeNull();
  });
});
