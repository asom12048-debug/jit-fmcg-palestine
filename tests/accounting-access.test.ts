import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { testRequest } from "./helpers/test-request";

const mocks = vi.hoisted(() => ({ getToken: vi.fn() }));
vi.mock("next-auth/jwt", () => ({ getToken: mocks.getToken }));
import middleware from "../middleware";

const check = async (path: string, role?: string) => {
  mocks.getToken.mockResolvedValueOnce(role ? { id: "actor-1", role, credentialVersion: "valid-stamp" } : null);
  const request = new NextRequest(testRequest(path).url);
  return middleware(request);
};

beforeEach(() => {
  vi.stubEnv("NEXTAUTH_SECRET", "test-only-nextauth-secret");
  mocks.getToken.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("accounting workspace routing", () => {
 it("redirects accountant admin-page visits and blocks direct administrative API calls", async () => {
  expect((await check("/admin/products", "ACCOUNTANT")).headers.get("location")).toBe(testRequest("/accounting").url);
  expect((await check("/api/admin/products", "ACCOUNTANT")).status).toBe(403);
  expect((await check("/api/orders", "ACCOUNTANT")).status).toBe(403);
 });
 it("permits accounting routes only for the two financial roles", async () => {
  expect((await check("/api/accountant/sales-export", "ACCOUNTANT")).status).toBe(200);
  expect((await check("/accounting/shifts", "ADMIN")).status).toBe(200);
  expect((await check("/api/accountant/zero-out-shift", "RETAILER")).status).toBe(403);
  expect((await check("/api/accountant/sales-export")).status).toBe(401);
 });
 it("rejects tokens without a credential version", async () => {
  mocks.getToken.mockResolvedValueOnce({ id: "actor-1", role: "ADMIN" });
  expect((await middleware(new NextRequest(testRequest("/api/admin/products").url))).status).toBe(401);
 });
});
