import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { testRequest } from "../helpers/test-request";

const state = vi.hoisted(() => ({ userId: "", client: null as PrismaClient | null }));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: { id: state.userId, role: "DRIVER" } }) }));
vi.mock("@/lib/security-audit", () => ({ securityAudit: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: new Proxy({}, {
  get(_target, key) {
    if (!state.client) throw new Error("Isolated delivery database is not initialized");
    const value = Reflect.get(state.client, key, state.client);
    return typeof value === "function" ? value.bind(state.client) : value;
  },
}) }));
import { POST } from "../../src/app/api/driver/confirm-delivery/route";
import { loadDriverOrderGps } from "@/lib/driver-order-gps";
import { driverStopLinks } from "@/lib/driver-stop-links";

const describeDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;
const baseUrl = process.env.DATABASE_URL;
const schemaName = `delivery_test_${crypto.randomUUID().replaceAll("-", "")}`;
let admin: PrismaClient | undefined;
let schemaCreated = false;

function validateTestDatabase(value: string) {
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.slice(1));
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") throw new Error("Expected PostgreSQL test database");
  if (!["localhost", "127.0.0.1", "::1"].includes(url.hostname) || database !== "jit_fmcg_test") {
    throw new Error("Delivery test requires local jit_fmcg_test database; refusing schema mutations");
  }
  if (url.searchParams.get("schema") && url.searchParams.get("schema") !== "public") throw new Error("Unexpected base schema");
  if (url.searchParams.has("sslmode") && url.searchParams.get("sslmode") !== "disable") throw new Error("SSL database connections are not permitted in disposable tests");
  if (url.searchParams.has("options")) throw new Error("Unexpected PostgreSQL connection options");
  if (!/^delivery_test_[a-f0-9]{32}$/.test(schemaName)) throw new Error("Unsafe test schema identifier");
  return url;
}

async function expectStatus(response: Response, expected: number) {
  if (response.status !== expected) {
    const body: unknown = await response.clone().json().catch(() => null);
    const error = body && typeof body === "object" && "error" in body ? (body as { error?: unknown }).error : null;
    const code = error && typeof error === "object" && "code" in error && typeof (error as { code?: unknown }).code === "string" ? (error as { code: string }).code : "UNKNOWN";
    throw new Error(`Delivery API returned HTTP ${response.status}, expected ${expected}; error code: ${code}`);
  }
  expect(response.status).toBe(expected);
}

describeDb("assigned order delivery through the real API and PostgreSQL", () => {
  beforeAll(async () => {
    if (!baseUrl) throw new Error("DATABASE_URL is required for PostgreSQL delivery integration tests");
    const url = validateTestDatabase(baseUrl);
    const isolatedUrl = new URL(url);
    isolatedUrl.searchParams.set("schema", schemaName);
    admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }, { schema: "public" }) });
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schemaName}"`);
    schemaCreated = true;
    // The migration runner explicitly selects search_path from the schema URL parameter.
    execFileSync("npm", ["run", "db:deploy"], { env: { ...process.env, DATABASE_URL: isolatedUrl.toString() }, stdio: "pipe", timeout: 120_000 });
    // PrismaPg's schema option qualifies ORM models, but raw SQL in
    // loadDriverOrderGps uses unqualified table names. Configure the pg
    // connection's search_path as well, on every pooled connection.
    const runtimeUrl = new URL(isolatedUrl);
    runtimeUrl.searchParams.set("options", `-csearch_path=${schemaName}`);
    state.client = new PrismaClient({ adapter: new PrismaPg({ connectionString: runtimeUrl.toString() }, { schema: schemaName }) });
    await state.client.$connect();
    const active = await state.client.$queryRaw<Array<{ name: string | null }>>`SELECT current_schema() AS name`;
    expect(active[0]?.name).toBe(schemaName);
    const tables = await state.client.$queryRaw<Array<{ name: string }>>`
      SELECT table_name AS name FROM information_schema.tables
      WHERE table_schema = ${schemaName}
        AND table_name IN ('User', 'Order', 'CashTransaction', 'CashbackLedger')`;
    expect(new Set(tables.map(row => row.name))).toEqual(new Set(["User", "Order", "CashTransaction", "CashbackLedger"]));
    const migration = await state.client.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS count FROM information_schema.tables
      WHERE table_schema = ${schemaName} AND table_name = '_AppMigration'`;
    expect(migration[0]?.count).toBe(1n);
  }, 150_000);

  afterAll(async () => {
    state.userId = "";
    try { await state.client?.$disconnect(); }
    finally {
      state.client = null;
      try { if (admin && schemaCreated) await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`); }
      finally { await admin?.$disconnect(); }
    }
  }, 30_000);

  it("rejects unassigned drivers and incorrect cash, delivers once and preserves balances", async () => {
    const db = state.client;
    if (!db) throw new Error("Delivery test database missing");
    const tag = crypto.randomUUID();
    const email = (role: string) => `${role}-${tag}@test.invalid`;
    const driver = await db.user.create({ data: { email: email("driver"), passwordHash: "unused", name: "Driver test", role: "DRIVER" } });
    const owner = await db.user.create({ data: { email: email("retailer"), passwordHash: "unused", name: "Retailer test", role: "RETAILER" } });
    const store = await db.retailerStore.create({ data: { ownerId: owner.id, shopName: "Delivery test", city: "Test", zone: "Test" } });
    const shift = await db.driverShift.create({ data: { driverId: driver.id, totalLoadedValue: "125.50" } });
    const order = await db.order.create({ data: { retailerId: store.id, shiftId: shift.id, status: "LOADED_ON_VEHICLE", subtotalAmount: "125.50", totalDiscountSaved: 0, totalCashbackEarned: "1.25", redeemedCashback: 0, finalPayableCod: "125.50" } });
    const idempotencyKey = crypto.randomUUID();
    const confirm = (cashCollected: number) => POST(new Request(testRequest("/api/driver/confirm-delivery"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id, cashCollected, idempotencyKey }) }));
    state.userId = `unassigned-${tag}`;
    expect(await loadDriverOrderGps(shift.id)).toEqual([]);
    await expectStatus(await confirm(125.5), 404);
    state.userId = driver.id;
    const [stop] = await loadDriverOrderGps(shift.id);
    expect(stop?.orderId).toBe(order.id);
    expect(driverStopLinks(stop, { latitude: stop.registeredLatitude, longitude: stop.registeredLongitude }, stop.phone).gpsStatus).toBe("missing");
    await expectStatus(await confirm(125), 400);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("LOADED_ON_VEHICLE");
    await expectStatus(await confirm(125.5), 200);
    await expectStatus(await confirm(125.5), 200);
    const delivered = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(delivered.status).toBe("DELIVERED_PAID");
    expect(delivered.deliveredAt).toBeInstanceOf(Date);
    expect(await loadDriverOrderGps(shift.id)).toEqual([]);
    const ledger = await db.cashTransaction.findMany({ where: { shiftId: shift.id, type: "DELIVERY_COLLECTION" } });
    expect(ledger).toHaveLength(1);
    expect(ledger[0].amount.toFixed(2)).toBe("125.50");
    const balance = await db.driverShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(balance.currentCashInHand.toFixed(2)).toBe("125.50");
    expect(balance.totalCollectedCash.toFixed(2)).toBe("125.50");
    expect(await db.cashbackLedger.count({ where: { orderId: order.id, type: "EARNED" } })).toBe(1);
    expect((await db.retailerStore.findUniqueOrThrow({ where: { id: store.id } })).cashbackBalance.toFixed(2)).toBe("1.25");
  }, 30_000);
});
