import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { testRequest } from "./helpers/test-request";

const mocks = vi.hoisted(() => ({ getToken: vi.fn(), fetch: vi.fn() }));
vi.mock("next-auth/jwt", () => ({ getToken: mocks.getToken }));
import middleware from "../middleware";

const check = async (path: string, role?: string) => {
  mocks.getToken.mockResolvedValueOnce(role ? { id: "actor-1", role, credentialVersion: "valid-stamp" } : null);
  const request = new NextRequest(testRequest(path).url);
  return middleware(request);
};
const liveRole = (role: string) => mocks.fetch.mockResolvedValueOnce(Response.json({ role }));

beforeEach(() => {
  vi.stubEnv("NEXTAUTH_SECRET", "test-only-nextauth-secret");
  mocks.getToken.mockReset();
  mocks.fetch.mockReset();
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.fetch.mockImplementation(async () => Response.json({ role: "ADMIN" }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("accounting workspace routing", () => {
 it("redirects accountant admin-page visits and blocks direct administrative API calls", async () => {
  liveRole("ACCOUNTANT");
  expect((await check("/admin/products", "ACCOUNTANT")).headers.get("location")).toBe(testRequest("/accounting").url);
  liveRole("ACCOUNTANT");
  expect((await check("/api/admin/products", "ACCOUNTANT")).status).toBe(403);
  liveRole("ACCOUNTANT");
  expect((await check("/api/orders", "ACCOUNTANT")).status).toBe(403);
 });
 it("permits accounting routes only for the two financial roles", async () => {
  liveRole("ACCOUNTANT");
  expect((await check("/api/accountant/sales-export", "ACCOUNTANT")).status).toBe(200);
  expect((await check("/accounting/shifts", "ADMIN")).status).toBe(200);
  liveRole("RETAILER");
  expect((await check("/api/accountant/zero-out-shift", "RETAILER")).status).toBe(403);
  expect((await check("/api/accountant/sales-export")).status).toBe(401);
 });
 it("rejects tokens without a credential version", async () => {
  mocks.getToken.mockResolvedValueOnce({ id: "actor-1", role: "ADMIN" });
  expect((await middleware(new NextRequest(testRequest("/api/admin/products").url))).status).toBe(401);
  expect(mocks.fetch).not.toHaveBeenCalled();
 });
 it("rejects an old password session even if its JWT still says ADMIN", async () => {
  mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
  expect((await check("/api/admin/products", "ADMIN")).status).toBe(401);
 });
 it("uses the live role instead of an obsolete ADMIN claim", async () => {
  liveRole("RETAILER");
  expect((await check("/api/admin/products", "ADMIN")).status).toBe(403);
  liveRole("ACCOUNTANT");
  expect((await check("/api/accountant/sales-export", "ADMIN")).status).toBe(200);
 });
 it("denies access when the account-state service is unavailable", async () => {
  mocks.fetch.mockRejectedValueOnce(new Error("database down"));
  expect((await check("/api/admin/products", "ADMIN")).status).toBe(503);
 });
});
