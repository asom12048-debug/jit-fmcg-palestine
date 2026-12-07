import { readFile, writeFile } from "node:fs/promises";

const mainPath = new URL("../prisma/schema.prisma", import.meta.url);
const modulePath = new URL("../prisma/warehouse.prisma", import.meta.url);
const marker = "// --- WAREHOUSE DOMAIN (generated; do not edit below) ---";
const [main, moduleText] = await Promise.all([readFile(mainPath, "utf8"), readFile(modulePath, "utf8")]);
const base = main.split(marker)[0].trimEnd();
const referenceFields = {
  Supplier: "  purchaseOrders PurchaseOrder[]",
  Product: [
    "  units ProductUnit[]",
    "  inventoryLots InventoryLot[]",
    "  stockBalances StockBalance[]",
    "  stockMovements StockMovement[]",
    "  purchaseOrderItems PurchaseOrderItem[]",
    "  receiptItems GoodsReceiptItem[]",
    "  cycleCountLines CycleCountLine[]",
  ].join("\n"),
};
let merged = base;
for (const [model, fields] of Object.entries(referenceFields)) {
  const pattern = new RegExp(`model ${model} \\{`);
  if (!pattern.test(merged)) throw new Error(`Missing model ${model}`);
  if (!merged.includes(fields.split("\n")[0])) merged = merged.replace(pattern, `model ${model} {\n${fields}`);
}
const cleanModule = moduleText.replace(/^\/\/.*\n/gm, "").trim();
await writeFile(mainPath, `${merged}\n\n${marker}\n${cleanModule}\n`);
console.log("Warehouse schema merged into prisma/schema.prisma");
