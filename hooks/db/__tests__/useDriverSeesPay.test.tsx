/**
 * `useDriverSeesPay` — the one local read behind every "show the price?" gate.
 *
 * Two halves, tested apart because they fail differently. The query is plain
 * Kysely and is run against a real SQLite (same split as `useContact.test.ts`):
 * what matters is that it asks for exactly this driver's `vendor_uuid` and no
 * one else's. The hook around it is wiring, and the behaviour worth pinning
 * there is the failure direction — with no scope, no row, or nothing loaded yet
 * the answer is "hide", and with no scope it never queries at all (the same
 * "null means build no query, never read unscoped" rule `useDriverScope` states).
 */

import React from "react";

import {
  buildDriverVendorQuery,
  useDriverSeesPay,
} from "@/hooks/db/useDriverSeesPay";

import {
  mockDb,
  resetTestDb,
  seedDriver,
} from "@/library/photoUploadQueue/runtime/__tests__/testDb";

jest.mock("@/library/powersync/db", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const {
    mockDb: database,
  } = require("@/library/photoUploadQueue/runtime/__tests__/testDb");
  return { __esModule: true, db: database, powerSyncDb: {} };
});

type VendorRow = { vendor_uuid: string | null };

// `mock`-prefixed so Jest's hoisting allows the factories below to close over them.
let mockQueryResult: { data?: VendorRow[] } = {};
let mockCompiledQuery: unknown = "never-called";
jest.mock("@/library/powersync/typedQuery", () => ({
  __esModule: true,
  expect: () => undefined,
  useTypedQuery: (compiled: unknown) => {
    mockCompiledQuery = compiled;
    return mockQueryResult;
  },
}));

let mockScope: { userUuid: string; driverUuid: string } | null = null;
jest.mock("@/hooks/useDriverScope", () => ({
  __esModule: true,
  useDriverScope: () => mockScope,
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestRenderer = require("react-test-renderer") as {
  act: (callback: () => void) => void;
  create: (element: React.ReactElement) => unknown;
};

function readHook(): boolean {
  let seen: boolean | undefined;
  function Probe() {
    seen = useDriverSeesPay();
    return null;
  }
  TestRenderer.act(() => {
    TestRenderer.create(<Probe />);
  });
  if (seen === undefined) throw new Error("the hook never rendered");
  return seen;
}

async function runQuery(driverUuid: string) {
  const { rows } = await mockDb.executeQuery(
    buildDriverVendorQuery(driverUuid).compile(),
  );
  return rows as VendorRow[];
}

beforeEach(async () => {
  await resetTestDb();
  mockScope = null;
  mockQueryResult = {};
  mockCompiledQuery = "never-called";
});

describe("buildDriverVendorQuery", () => {
  it("returns the vendor of a driver who has one", async () => {
    const driver = await seedDriver("with-vendor");
    await mockDb
      .updateTable("Drivers")
      .set({ vendor_uuid: "vendor-1" })
      .where("id", "=", driver.driverUuid)
      .execute();

    expect(await runQuery(driver.driverUuid)).toEqual([
      { vendor_uuid: "vendor-1" },
    ]);
  });

  it("returns a NULL vendor for a driver who has none", async () => {
    const driver = await seedDriver("no-vendor");

    expect(await runQuery(driver.driverUuid)).toEqual([{ vendor_uuid: null }]);
  });

  it("returns nothing for a driver row that has not synced yet", async () => {
    expect(await runQuery("driver-not-here")).toHaveLength(0);
  });

  // Drivers sync one row per device, but the rule belongs in the query, not in
  // that sync shape: another driver's vendor must never answer for this one.
  it("does not return another driver's vendor", async () => {
    const mine = await seedDriver("mine");
    const other = await seedDriver("other");
    await mockDb
      .updateTable("Drivers")
      .set({ vendor_uuid: "vendor-of-other" })
      .where("id", "=", other.driverUuid)
      .execute();

    expect(await runQuery(mine.driverUuid)).toEqual([{ vendor_uuid: null }]);
  });
});

describe("useDriverSeesPay", () => {
  it("hides pay, and asks the database nothing, with no driver scope", () => {
    mockScope = null;
    mockQueryResult = { data: [{ vendor_uuid: "vendor-1" }] };

    expect(readHook()).toBe(false);
    expect(mockCompiledQuery).toBeNull();
  });

  it("hides pay while the driver row is still loading", () => {
    mockScope = { userUuid: "u-1", driverUuid: "d-1" };
    mockQueryResult = { data: undefined };

    expect(readHook()).toBe(false);
  });

  it("hides pay when the driver row is not there", () => {
    mockScope = { userUuid: "u-1", driverUuid: "d-1" };
    mockQueryResult = { data: [] };

    expect(readHook()).toBe(false);
  });

  it("hides pay from a driver whose vendor_uuid is NULL", () => {
    mockScope = { userUuid: "u-1", driverUuid: "d-1" };
    mockQueryResult = { data: [{ vendor_uuid: null }] };

    expect(readHook()).toBe(false);
  });

  it("shows pay to a driver who has a vendor", () => {
    mockScope = { userUuid: "u-1", driverUuid: "d-1" };
    mockQueryResult = { data: [{ vendor_uuid: "vendor-1" }] };

    expect(readHook()).toBe(true);
  });

  it("asks about the scoped driver and no one else", () => {
    mockScope = { userUuid: "u-1", driverUuid: "d-7" };
    mockQueryResult = { data: [] };

    readHook();

    expect(
      (mockCompiledQuery as { parameters: unknown[] }).parameters,
    ).toContain("d-7");
  });
});
