import { readFile, writeFile } from "node:fs/promises";

const mainPath = new URL("../prisma/schema.prisma", import.meta.url);
const warehousePath = new URL("../prisma/warehouse.prisma", import.meta.url);
const fulfillmentPath = new URL("../prisma/fulfillment.prisma", import.meta.url);
const marker = "// --- OPERATIONS DOMAINS (generated; do not edit below) ---";
const legacyMarker = "// --- WAREHOUSE DOMAIN (generated; do not edit below) ---";
const [main, warehouseText, fulfillmentText] = await Promise.all([readFile(mainPath, "utf8"), readFile(warehousePath, "utf8"), readFile(fulfillmentPath, "utf8")]);
let merged = main.split(marker)[0].split(legacyMarker)[0].trimEnd();
const fields = {
  Supplier: ["  purchaseOrders PurchaseOrder[]"],
  Product: ["  units ProductUnit[]", "  inventoryLots InventoryLot[]", "  stockBalances StockBalance[]", "  stockMovements StockMovement[]", "  purchaseOrderItems PurchaseOrderItem[]", "  receiptItems GoodsReceiptItem[]", "  cycleCountLines CycleCountLine[]", "  fulfillmentAllocations FulfillmentAllocation[]"],
  Order: ["  fulfillment OrderFulfillment?"],
  OrderItem: ["  fulfillmentAllocations FulfillmentAllocation[]"],
  Warehouse: ["  fulfillments OrderFulfillment[]"],
  WarehouseLocation: ["  fulfillmentAllocations FulfillmentAllocation[]"],
  InventoryLot: ["  fulfillmentAllocations FulfillmentAllocation[]"],
};
for (const [model, additions] of Object.entries(fields)) {
  const pattern = new RegExp(`model ${model} \\{`);
  if (!pattern.test(merged) && !warehouseText.includes(`model ${model} {`)) throw new Error(`Missing model ${model}`);
  for (const field of additions) {
    if (!merged.includes(field) && !warehouseText.includes(`${field}\n`)) merged = merged.replace(pattern, `model ${model} {\n${field}`);
    else if (warehouseText.includes(`model ${model} {`) && !warehouseText.includes(field)) {
      // Fields for warehouse-domain models are injected into the generated module below.
    }
  }
}
let warehouseModule = warehouseText.replace(/^\/\/.*\n/gm, "").trim();
for (const model of ["Warehouse", "WarehouseLocation", "InventoryLot"]) {
  const pattern = new RegExp(`model ${model} \\{`);
  for (const field of fields[model]) if (!warehouseModule.includes(field)) warehouseModule = warehouseModule.replace(pattern, `model ${model} {\n${field}`);
}
const fulfillmentModule = fulfillmentText.trim();
await writeFile(mainPath, `${merged}\n\n${marker}\n${warehouseModule}\n\n${fulfillmentModule}\n`);
console.log("Warehouse and fulfillment schemas merged into prisma/schema.prisma");
