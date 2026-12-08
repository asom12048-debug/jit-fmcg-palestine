import { describe, expect, it } from "vitest";
import { buildProcurementSummary } from "@/lib/procurement";

const supplier = { name: "مورد القدس", phone: "0590000000", contactPerson: "أحمد" };

describe("buildProcurementSummary", () => {
  it("يجمع الصنف نفسه عبر الطلبات ويرتب الموردين حسب الكمية", () => {
    const result = buildProcurementSummary([
      { orderId: "o1", productId: "p1", quantity: 3, product: { sku: "A", name: "أرز", unitSize: "كرتونة", supplierId: "s1", supplier } },
      { orderId: "o2", productId: "p1", quantity: 2, product: { sku: "A", name: "أرز", unitSize: "كرتونة", supplierId: "s1", supplier } },
      { orderId: "o3", productId: "p2", quantity: 8, product: { sku: "B", name: "سكر", unitSize: "كيس", supplierId: "s2", supplier: { ...supplier, name: "مورد نابلس" } } },
    ]);

    expect(result[0]).toMatchObject({ supplierId: "s2", totalQuantity: 8 });
    expect(result[1].products[0]).toMatchObject({ productId: "p1", quantity: 5, orderCount: 2 });
  });

  it("يعيد قائمة فارغة عند عدم وجود طلبات", () => {
    expect(buildProcurementSummary([])).toEqual([]);
  });
});
