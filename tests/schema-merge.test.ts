import { describe, expect, it } from "vitest";
// The production merge utility is intentionally an executable ESM .mjs file.
// @ts-expect-error TypeScript does not associate sibling declarations with relative .mjs imports under bundler resolution.
import { mergeOperationsSchemas, OPERATIONS_MARKER } from "../scripts/merge-warehouse-schema.mjs";

const main = `generator client {\n  provider = "prisma-client"\n}\n\nmodel Supplier {\n  id String @id\n}\nmodel Product {\n  id String @id\n}\nmodel Order {\n  id String @id\n}\nmodel OrderItem {\n  id String @id\n}\nmodel User {\n  id String @id\n}`;
const warehouse = `// reference\nenum WarehouseStatus {\n  ACTIVE\n  INACTIVE\n}\nmodel Warehouse {\n  id String @id\n}\nmodel WarehouseLocation {\n  id String @id\n}\nmodel InventoryLot {\n  id String @id\n}`;
const fulfillment = `enum FulfillmentStatus {\n  PENDING\n  RESERVED\n}`;
const delivery = `enum DeliveryStatus {\n  PLANNED\n  CLOSED\n}`;

describe("mergeOperationsSchemas", () => {
  it("يدمج المجالات ويضيف العلاقات إلى كل نموذج صحيح", () => {
    const result = mergeOperationsSchemas({ main, warehouse, fulfillment, delivery });
    expect(result).toContain(OPERATIONS_MARKER);
    expect(result).toContain("model Warehouse {\n  fulfillments OrderFulfillment[]\n  deliveryRuns DeliveryRun[]");
    expect(result).toContain("model Product {\n  units ProductUnit[]");
    expect(result).toContain("model OrderItem {\n  fulfillmentAllocations FulfillmentAllocation[]\n  deliveryItems DeliveryItem[]");
    expect(result).toContain("model InventoryLot {\n  fulfillmentAllocations FulfillmentAllocation[]");
  });

  it("يضيف الحقل المتشابه إلى أكثر من نموذج ولا يفحص المخطط عالميًا", () => {
    const result = mergeOperationsSchemas({ main, warehouse, fulfillment, delivery });
    expect(result.match(/fulfillmentAllocations FulfillmentAllocation\[\]/g)).toHaveLength(4);
    expect(result.match(/deliveryItems DeliveryItem\[\]/g)).toHaveLength(2);
  });

  it("يكون ثابتًا عند تشغيل الدمج أكثر من مرة ولا يكرر العلاقات", () => {
    const first = mergeOperationsSchemas({ main, warehouse, fulfillment, delivery });
    const second = mergeOperationsSchemas({ main: first, warehouse, fulfillment, delivery });
    expect(second).toBe(first);
    expect(second.match(/fulfillments OrderFulfillment\[\]/g)).toHaveLength(1);
    expect(second.match(/deliveryRuns DeliveryRun\[\]/g)).toHaveLength(2);
  });

  it("يفشل بوضوح عند غياب نموذج مطلوب", () => {
    expect(() => mergeOperationsSchemas({ main: main.replace(/model User[\s\S]*$/, ""), warehouse, fulfillment, delivery })).toThrow("Missing model User");
  });

  it("يرفض اسم نموذج موجودًا في تعليق فقط", () => {
    const malformed = main.replace("model User {\n  id String @id\n}", "// model User { not a real model }");
    expect(() => mergeOperationsSchemas({ main: malformed, warehouse, fulfillment, delivery })).toThrow("Missing model User");
  });

  it("لا يعتبر اسم علاقة موجودًا في تعليق علاقة صحيحة", () => {
    const withNoise = main.replace("model Product {", "// units ProductUnit[]\nmodel Product {");
    expect(mergeOperationsSchemas({ main: withNoise, warehouse, fulfillment, delivery })).toContain("model Product {\n  units ProductUnit[]");
  });

  it("يستبدل القسم المولد التالف بدل مضاعفته", () => {
    const result = mergeOperationsSchemas({ main: `${main}\n\n${OPERATIONS_MARKER}\nenum Broken { VALUE`, warehouse, fulfillment, delivery });
    expect(result.split(OPERATIONS_MARKER)).toHaveLength(2);
    expect(result).not.toContain("enum Broken");
  });

  it("يتعامل مع CRLF من دون اعتبار العلاقات مفقودة", () => {
    const result = mergeOperationsSchemas({ main: main.replace(/\n/g, "\r\n"), warehouse, fulfillment, delivery });
    expect(result).toContain("purchaseOrders PurchaseOrder[]");
    expect(result).toContain("deliveryStop DeliveryStop?");
  });

  it("يفشل عندما يكون نموذج المستودع غير موجود في أي مصدر", () => {
    const malformedWarehouse = warehouse.replace(/model Warehouse \{[\s\S]*?(?=model WarehouseLocation)/, "");
    expect(() => mergeOperationsSchemas({ main, warehouse: malformedWarehouse, fulfillment, delivery })).toThrow("Missing model Warehouse");
  });
});
