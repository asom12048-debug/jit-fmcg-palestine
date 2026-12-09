import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql } }));
import { deliveryDirections } from "../src/lib/delivery-directions";
import { loadDriverOrderGps } from "../src/lib/driver-order-gps";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({ user: { id: "driver" } }); mocks.sql.mockResolvedValue([]); });
describe("assigned delivery GPS", () => {
 it("uses the order snapshot before registration and builds a directions URL", () => {
  const result = deliveryDirections({ latitude: 31.9, longitude: 35.2 }, { latitude: 32, longitude: 35 });
  expect(result?.source).toBe("order");
  const url = new URL(result!.href);
  expect(url.protocol).toBe("https:");
  expect(url.host).toBe("www.google.com");
  expect(url.pathname).toBe("/maps/dir/");
  expect(url.searchParams.get("api")).toBe("1");
  expect(url.searchParams.get("destination")).toBe("31.9,35.2");
  expect(url.searchParams.get("dir_action")).toBe("navigate");
 });
 it("falls back to a complete valid pair and never guesses a destination", () => {
  expect(deliveryDirections({ latitude: 31, longitude: null }, { latitude: 32, longitude: 35 })?.source).toBe("registration");
  expect(deliveryDirections({ latitude: 31, longitude: null }, { latitude: null, longitude: 35 })).toBeNull();
  expect(deliveryDirections({ latitude: 91, longitude: 35 }, { latitude: 31, longitude: Infinity })).toBeNull();
  expect(deliveryDirections()).toBeNull();
 });
 it("does not read any coordinates for unauthorized roles", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(loadDriverOrderGps("shift")).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["DRIVER"]);
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("checks the session driver, active shift, order state and current run before returning coordinates", async () => {
  await loadDriverOrderGps("shift");
  const [parts, ...args] = mocks.sql.mock.calls[0];
  expect(args).toEqual(["shift", "driver"]);
  const sql = parts.join("?");
  expect(sql).toContain('sh."driverId" = ?');
  expect(sql).toContain(`sh."status" = 'OPEN'`);
  expect(sql).toContain(`o."status" = 'LOADED_ON_VEHICLE'`);
  expect(sql).toContain('r."driverId" = sh."driverId"');
  expect(sql).toContain('p."userId" = store."ownerId"');
 });
});
