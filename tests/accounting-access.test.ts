import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("next-auth", () => ({ default: () => ({ auth: (handler: unknown) => handler }) }));
import middleware from "../middleware";

const origin = "https://<scrubbed-url-domain>";
const check = (path: string, role?: string) => {
 const request = Object.assign(new NextRequest(new URL(path, origin)), { auth: role ? { user: { role } } : null });
 return (middleware as unknown as (req: typeof request) => Response)(request);
};

describe("accounting workspace routing", () => {
 it("redirects accountant admin-page visits and blocks direct administrative API calls", () => {
  expect(check("/admin/products", "ACCOUNTANT").headers.get("location")).toBe(new URL("/accounting", origin).href);
  expect(check("/api/admin/products", "ACCOUNTANT").status).toBe(403);
  expect(check("/api/orders", "ACCOUNTANT").status).toBe(403);
 });
 it("permits accounting routes only for the two financial roles", () => {
  expect(check("/api/accountant/sales-export", "ACCOUNTANT").status).toBe(200);
  expect(check("/accounting/shifts", "ADMIN").status).toBe(200);
  expect(check("/api/accountant/zero-out-shift", "RETAILER").status).toBe(403);
  expect(check("/api/accountant/sales-export").status).toBe(401);
 });
});
