/**
 * `TripTitleRow` — the trip card's heading: bleacher number, damage badge, pay.
 *
 * The bug this pins: the damage-report badge sat *inside* the title `<Text>`.
 * iOS lays a `View` nested in `Text` out as part of the line, but Android treats
 * it as an inline placeholder that the line's height ignores, so whatever came
 * next — the date, or the pay pill when it wrapped — was drawn underneath it.
 * A Jest render cannot show overlap, so the test asserts the cause instead: a
 * `View` must never be a descendant of a `Text`. The badge and the pay are
 * siblings of the title in a wrapping row, which both platforms lay out the same.
 */

import React from "react";
import { Text, View } from "react-native";

import TripTitleRow from "@/components/widgets/trip/TripTitleRow";

jest.mock("@/hooks/useTheme", () => ({
  __esModule: true,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useTheme: () => ({ theme: require("@/constants/theme").themes.light }),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestRenderer = require("react-test-renderer") as {
  act: (callback: () => void) => void;
  create: (element: React.ReactElement) => { toJSON: () => unknown };
};

type Rendered = ReturnType<typeof TestRenderer.create>;
type Json = {
  type: string;
  props?: Record<string, unknown>;
  children?: unknown;
};

function render(node: React.ReactElement): Rendered {
  let tree!: Rendered;
  TestRenderer.act(() => {
    tree = TestRenderer.create(node);
  });
  return tree;
}

/** Every host node in the tree, with whether a `Text` sits above it. */
function walk(
  node: unknown,
  insideText: boolean,
  visit: (json: Json, insideText: boolean) => void,
): void {
  if (Array.isArray(node)) {
    node.forEach((child) => walk(child, insideText, visit));
    return;
  }
  if (node && typeof node === "object") {
    const json = node as Json;
    visit(json, insideText);
    walk(json.children, insideText || json.type === "Text", visit);
  }
}

function viewsInsideText(tree: Rendered): number {
  let count = 0;
  walk(tree.toJSON(), false, (json, insideText) => {
    if (insideText && json.type === "View") count += 1;
  });
  return count;
}

function has(tree: Rendered, testID: string): boolean {
  let found = false;
  walk(tree.toJSON(), false, (json) => {
    if (json.props?.testID === testID) found = true;
  });
  return found;
}

function allText(tree: Rendered): string {
  const seen: string[] = [];
  const collect = (node: unknown): void => {
    if (typeof node === "string") seen.push(node);
    else if (Array.isArray(node)) node.forEach(collect);
    else if (node && typeof node === "object") {
      collect((node as Json).children);
    }
  };
  collect(tree.toJSON());
  return seen.join("");
}

const BADGE = <View testID="damage-badge" />;
const PAY = <View testID="pay" />;

describe("the check itself", () => {
  // Without this, a detector that never fires would let the real tests pass.
  it("flags a View nested inside a Text", () => {
    const tree = render(
      <Text>
        Bleacher #4 <View />
      </Text>,
    );

    expect(viewsInsideText(tree)).toBe(1);
  });
});

describe("TripTitleRow", () => {
  it("shows the title", () => {
    const tree = render(<TripTitleRow title="Bleacher #4" />);

    expect(allText(tree)).toContain("Bleacher #4");
  });

  it("puts the damage badge beside the title, not inside it", () => {
    const tree = render(
      <TripTitleRow title="Bleacher #4" damageBadge={BADGE} />,
    );

    expect(has(tree, "damage-badge")).toBe(true);
    expect(viewsInsideText(tree)).toBe(0);
  });

  it("puts the pay beside the title, not inside it", () => {
    const tree = render(<TripTitleRow title="Bleacher #4" pay={PAY} />);

    expect(has(tree, "pay")).toBe(true);
    expect(viewsInsideText(tree)).toBe(0);
  });

  it("keeps both out of the title when there are both", () => {
    const tree = render(
      <TripTitleRow title="Bleacher #4" damageBadge={BADGE} pay={PAY} />,
    );

    expect(has(tree, "damage-badge")).toBe(true);
    expect(has(tree, "pay")).toBe(true);
    expect(viewsInsideText(tree)).toBe(0);
  });

  // A trip with no bleacher yet still has pay and may carry a badge.
  it("still shows the badge and pay when there is no title", () => {
    const tree = render(
      <TripTitleRow title={null} damageBadge={BADGE} pay={PAY} />,
    );

    expect(has(tree, "damage-badge")).toBe(true);
    expect(has(tree, "pay")).toBe(true);
    expect(allText(tree)).toBe("");
  });

  it("renders no badge when none is given", () => {
    const tree = render(<TripTitleRow title="Bleacher #4" pay={PAY} />);

    expect(has(tree, "damage-badge")).toBe(false);
  });
});
