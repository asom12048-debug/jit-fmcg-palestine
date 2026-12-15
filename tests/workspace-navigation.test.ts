import { describe, expect, it } from "vitest";
import { currentWorkspaceLink, workspaceGroup, workspaceSearch } from "../src/lib/workspace-navigation";

describe("operations workspace navigation", () => {
 it("selects the deepest real section, not a partial segment", () => {
  const links = [{ href: "/accounting" }, { href: "/accounting/shifts" }];
  expect(currentWorkspaceLink("/accounting/shifts/one", links)).toBe(links[1]);
  expect(currentWorkspaceLink("/accounting/shifts-other", links)).toBe(links[0]);
  expect(currentWorkspaceLink("/accounting-extra", links)).toBeUndefined();
 });
 it("normalizes Arabic spelling and marks for navigation search", () => {
  expect(workspaceSearch("  إضَافَة مَحَلّ ")).toBe(workspaceSearch("اضافة محل"));
 });
 it("keeps role-specific operational groups", () => {
  expect(workspaceGroup("field", "/driver/shops/tracking")).toBe("العمل الميداني");
  expect(workspaceGroup("admin", "/admin/warehouse/delivery")).toBe("التشغيل والإمداد");
  expect(workspaceGroup("admin", "/admin/product-demand")).toBe("التحليلات والتقارير");
  expect(workspaceGroup("admin", "/accounting")).toBe("المالية");
  expect(workspaceGroup("accounting", "/accounting/audit")).toBe("التسوية والتدقيق");
 });
});
