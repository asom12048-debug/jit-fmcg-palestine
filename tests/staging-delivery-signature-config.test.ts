import { describe, expect, it } from "vitest";
import { checkStagingDeliverySignature } from "../scripts/check-staging-delivery-signature";

const grants = (rows: { adminId: string; warehouseIds: string[] }[]) => JSON.stringify(rows);
const a = { adminId: "admin-a", warehouseIds: ["warehouse-a"] };
const b = { adminId: "admin-b", warehouseIds: ["warehouse-b"] };
const valid = { REQUIRE_DRIVER_DELIVERY_PROOF: "true", DELIVERY_SIGNATURE_WAREHOUSE_GRANTS: grants([a, b]) };

describe("staging delivery signature preflight", () => {
  it("accepts two isolated administrator assignments", () => expect(checkStagingDeliverySignature(valid)).toEqual([]));
  it.each([undefined, "false", "TRUE"])("requires enforcement (%s)", flag => {
    expect(checkStagingDeliverySignature({ ...valid, REQUIRE_DRIVER_DELIVERY_PROOF: flag })).toContain("REQUIRE_DRIVER_DELIVERY_PROOF must be true.");
  });
  it.each([undefined, "{", "[]", grants([a, a]), grants([{ ...a, warehouseIds: ["*"] }])])("rejects missing or invalid grants", raw => {
    expect(checkStagingDeliverySignature({ ...valid, DELIVERY_SIGNATURE_WAREHOUSE_GRANTS: raw })).toHaveLength(1);
  });
  it("rejects a public grant variable without echoing its contents", () => {
    const errors = checkStagingDeliverySignature({ ...valid, NEXT_PUBLIC_DELIVERY_SIGNATURE_WAREHOUSE_GRANTS: "private-fixture-value" });
    expect(errors).toHaveLength(1);
    expect(errors.join(" ")).not.toContain("private-fixture-value");
  });
  it("rejects assignments that cannot prove isolation between warehouses", () => {
    const errors = checkStagingDeliverySignature({ ...valid, DELIVERY_SIGNATURE_WAREHOUSE_GRANTS: grants([a, { ...b, warehouseIds: a.warehouseIds }]) });
    expect(errors).toContain("Configure two test administrators scoped individually to two different warehouses.");
  });
  it("rejects duplicate warehouses within a grant", () => {
    const raw = grants([a, b, { adminId: "admin-c", warehouseIds: ["warehouse-a", "warehouse-a"] }]);
    expect(checkStagingDeliverySignature({ ...valid, DELIVERY_SIGNATURE_WAREHOUSE_GRANTS: raw })).toContain("Remove duplicate warehouse IDs within a grant.");
  });
});
