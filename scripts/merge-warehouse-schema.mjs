import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";

export const OPERATIONS_MARKER = "// --- OPERATIONS DOMAINS (generated; do not edit below) ---";
const LEGACY_MARKER = "// --- WAREHOUSE DOMAIN (generated; do not edit below) ---";

export const relationFields = {
  Supplier: ["  purchaseOrders PurchaseOrder[]"],
  Product: ["  units ProductUnit[]", "  inventoryLots InventoryLot[]", "  stockBalances StockBalance[]", "  stockMovements StockMovement[]", "  purchaseOrderItems PurchaseOrderItem[]", "  receiptItems GoodsReceiptItem[]", "  cycleCountLines CycleCountLine[]", "  fulfillmentAllocations FulfillmentAllocation[]", "  deliveryItems DeliveryItem[]"],
  Order: ["  fulfillment OrderFulfillment?", "  deliveryStop DeliveryStop?"],
  OrderItem: ["  fulfillmentAllocations FulfillmentAllocation[]", "  deliveryItems DeliveryItem[]"],
  User: ["  deliveryRuns DeliveryRun[]"],
  Warehouse: ["  fulfillments OrderFulfillment[]", "  deliveryRuns DeliveryRun[]"],
  WarehouseLocation: ["  fulfillmentAllocations FulfillmentAllocation[]"],
  InventoryLot: ["  fulfillmentAllocations FulfillmentAllocation[]"],
};

function modelPattern(model) {
  return new RegExp(`(^|\\n)model\\s+${model}\\s*\\{`);
}

function hasField(schema, field) {
  return schema.split("\n").some((line) => line.trim() === field.trim());
}

function insertFields(schema, model, fields) {
  const pattern = modelPattern(model);
  if (!pattern.test(schema)) throw new Error(`Missing model ${model}`);
  const missing = fields.filter((field) => !hasField(schema, field));
  if (!missing.length) return schema;
  return schema.replace(pattern, (match) => `${match}\n${missing.join("\n")}`);
}

function stripGeneratedSection(schema) {
  return schema.split(OPERATIONS_MARKER)[0].split(LEGACY_MARKER)[0].trimEnd();
}

function stripReferenceComments(schema) {
  return schema.replace(/^\/\/.*(?:\r?\n|$)/gm, "").trim();
}

export function mergeOperationsSchemas({ main, warehouse, fulfillment, delivery }) {
  let base = stripGeneratedSection(main);
  let warehouseModule = stripReferenceComments(warehouse);

  for (const [model, fields] of Object.entries(relationFields)) {
    if (modelPattern(model).test(base)) base = insertFields(base, model, fields);
    else if (modelPattern(model).test(warehouseModule)) warehouseModule = insertFields(warehouseModule, model, fields);
    else throw new Error(`Missing model ${model}`);
  }

  return `${base}\n\n${OPERATIONS_MARKER}\n${warehouseModule}\n\n${fulfillment.trim()}\n\n${delivery.trim()}\n`;
}

export async function mergeOperationsSchemaFiles({ mainPath, warehousePath, fulfillmentPath, deliveryPath }) {
  const [main, warehouse, fulfillment, delivery] = await Promise.all([
    readFile(mainPath, "utf8"),
    readFile(warehousePath, "utf8"),
    readFile(fulfillmentPath, "utf8"),
    readFile(deliveryPath, "utf8"),
  ]);
  const output = mergeOperationsSchemas({ main, warehouse, fulfillment, delivery });
  if (output !== main) await writeFile(mainPath, output);
  return output;
}

const isMain = process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url;
if (isMain) {
  await mergeOperationsSchemaFiles({
    mainPath: new URL("../prisma/schema.prisma", import.meta.url),
    warehousePath: new URL("../prisma/warehouse.prisma", import.meta.url),
    fulfillmentPath: new URL("../prisma/fulfillment.prisma", import.meta.url),
    deliveryPath: new URL("../prisma/delivery.prisma", import.meta.url),
  });
  console.log("Operations schemas merged into prisma/schema.prisma");
}
