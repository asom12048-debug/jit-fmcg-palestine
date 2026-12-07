import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const run = process.env.RUN_DB_TESTS === "true";
const describeDb = run ? describe : describe.skip;
const connectionString = process.env.DATABASE_URL ?? "postgresql://invalid";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
let driverId = "";
let shiftId = "";

describeDb("PostgreSQL financial integration", () => {
  beforeAll(async () => {
    await db.$queryRaw`SELECT 1`;
    const driver = await db.user.create({ data: { email: `test-driver-${suffix}@jit.ps`, name: "سائق اختبار", passwordHash: "not-used", role: "DRIVER" } });
    driverId = driver.id;
    shiftId = (await db.driverShift.create({ data: { driverId } })).id;
  });
  afterAll(async () => {
    if (shiftId) await db.cashAlert.deleteMany({ where: { shiftId } });
    if (shiftId) await db.driverShift.deleteMany({ where: { id: shiftId } });
    if (driverId) await db.user.deleteMany({ where: { id: driverId } });
    await db.$disconnect();
  });
  it("يتصل بقاعدة PostgreSQL", async () => {
    const rows = await db.$queryRaw<Array<{ value: number }>>`SELECT 1 AS value`;
    expect(rows[0]?.value).toBe(1);
  });
  it("ينشئ تنبيهًا واحدًا عند عبور الحد", async () => {
    await db.driverShift.update({ where: { id: shiftId }, data: { currentCashInHand: 16000 } });
    await db.driverShift.update({ where: { id: shiftId }, data: { currentCashInHand: 17000 } });
    const alerts = await db.cashAlert.findMany({ where: { shiftId, isResolved: false } });
    expect(alerts).toHaveLength(1);
  });
  it("يحل التنبيه ويرفض النقد السالب", async () => {
    await db.driverShift.update({ where: { id: shiftId }, data: { currentCashInHand: 14000 } });
    expect(await db.cashAlert.count({ where: { shiftId, isResolved: false } })).toBe(0);
    await expect(db.driverShift.update({ where: { id: shiftId }, data: { currentCashInHand: -1 } })).rejects.toThrow();
  });
});
