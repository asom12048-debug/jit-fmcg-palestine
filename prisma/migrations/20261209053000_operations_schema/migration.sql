-- Install operations tables before AccountingReceivable references delivery data.
-- The application migration runner owns the transaction.
CREATE TYPE "WarehouseStatus" AS ENUM ('ACTIVE','INACTIVE');
CREATE TYPE "LocationType" AS ENUM ('RECEIVING','STORAGE','PICKING','STAGING','QUARANTINE','DAMAGED');
CREATE TYPE "StockBucket" AS ENUM ('AVAILABLE','RESERVED','PICKED','LOADED','QUARANTINE','DAMAGED');
CREATE TYPE "StockMovementType" AS ENUM ('PURCHASE_RECEIPT','RESERVATION','RESERVATION_RELEASE','PICK','LOAD','DELIVERY','DELIVERY_RETURN','CUSTOMER_RETURN','DAMAGE','EXPIRY','TRANSFER_OUT','TRANSFER_IN','ADJUSTMENT_IN','ADJUSTMENT_OUT');
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT','APPROVED','PARTIALLY_RECEIVED','RECEIVED','CANCELLED');
CREATE TYPE "GoodsReceiptStatus" AS ENUM ('DRAFT','POSTED','REVERSED');
CREATE TYPE "CountStatus" AS ENUM ('DRAFT','IN_PROGRESS','REVIEW','POSTED','CANCELLED');
CREATE TYPE "FulfillmentStatus" AS ENUM ('PENDING','RESERVED','PICKING','PICKED','LOADED','DELIVERED','CANCELLED');
CREATE TYPE "DeliveryStatus" AS ENUM ('PLANNED','LOADED','OUT_FOR_DELIVERY','DELIVERED','PARTIALLY_DELIVERED','FAILED','CLOSED');
CREATE TYPE "PaymentMethod" AS ENUM ('CASH','BANK_TRANSFER','CREDIT');

CREATE TABLE "Warehouse" (
  "id" TEXT PRIMARY KEY, "code" TEXT NOT NULL UNIQUE, "name" TEXT NOT NULL, "city" TEXT NOT NULL, "address" TEXT,
  "status" "WarehouseStatus" NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Warehouse_city_status_idx" ON "Warehouse" ("city","status");
CREATE TABLE "WarehouseLocation" (
  "id" TEXT PRIMARY KEY, "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "code" TEXT NOT NULL, "name" TEXT NOT NULL, "type" "LocationType" NOT NULL DEFAULT 'STORAGE', "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WarehouseLocation_warehouseId_code_key" UNIQUE ("warehouseId","code")
);
CREATE INDEX "WarehouseLocation_warehouseId_type_isActive_idx" ON "WarehouseLocation" ("warehouseId","type","isActive");
CREATE TABLE "ProductUnit" (
  "id" TEXT PRIMARY KEY, "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "code" TEXT NOT NULL, "name" TEXT NOT NULL, "barcode" TEXT UNIQUE, "baseQuantity" INTEGER NOT NULL,
  "isPurchaseUnit" BOOLEAN NOT NULL DEFAULT false, "isSaleUnit" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductUnit_productId_code_key" UNIQUE ("productId","code")
);
CREATE INDEX "ProductUnit_productId_isSaleUnit_idx" ON "ProductUnit" ("productId","isSaleUnit");
CREATE TABLE "InventoryLot" (
  "id" TEXT PRIMARY KEY, "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "lotNumber" TEXT NOT NULL, "manufacturedAt" TIMESTAMP(3), "expiresAt" TIMESTAMP(3), "unitCost" DECIMAL(14,4) NOT NULL, "isBlocked" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InventoryLot_warehouseId_productId_lotNumber_key" UNIQUE ("warehouseId","productId","lotNumber")
);
CREATE INDEX "InventoryLot_productId_expiresAt_idx" ON "InventoryLot" ("productId","expiresAt");
CREATE INDEX "InventoryLot_warehouseId_isBlocked_idx" ON "InventoryLot" ("warehouseId","isBlocked");
CREATE TABLE "StockBalance" (
  "id" TEXT PRIMARY KEY, "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "locationId" TEXT NOT NULL REFERENCES "WarehouseLocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "lotId" TEXT REFERENCES "InventoryLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "bucket" "StockBucket" NOT NULL, "quantity" INTEGER NOT NULL DEFAULT 0, "version" INTEGER NOT NULL DEFAULT 0, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StockBalance_locationId_productId_lotId_bucket_key" UNIQUE ("locationId","productId","lotId","bucket")
);
CREATE INDEX "StockBalance_warehouseId_productId_bucket_idx" ON "StockBalance" ("warehouseId","productId","bucket");
CREATE INDEX "StockBalance_productId_quantity_idx" ON "StockBalance" ("productId","quantity");
CREATE TABLE "StockMovement" (
  "id" TEXT PRIMARY KEY, "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "locationId" TEXT NOT NULL REFERENCES "WarehouseLocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "lotId" TEXT REFERENCES "InventoryLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "type" "StockMovementType" NOT NULL, "bucket" "StockBucket" NOT NULL, "quantity" INTEGER NOT NULL,
  "balanceBefore" INTEGER NOT NULL, "balanceAfter" INTEGER NOT NULL, "referenceType" TEXT NOT NULL, "referenceId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL UNIQUE, "actorId" TEXT NOT NULL, "reason" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StockMovement_warehouseId_createdAt_idx" ON "StockMovement" ("warehouseId","createdAt");
CREATE INDEX "StockMovement_productId_createdAt_idx" ON "StockMovement" ("productId","createdAt");
CREATE INDEX "StockMovement_referenceType_referenceId_idx" ON "StockMovement" ("referenceType","referenceId");
CREATE TABLE "PurchaseOrder" (
  "id" TEXT PRIMARY KEY, "number" TEXT NOT NULL UNIQUE, "supplierId" TEXT NOT NULL REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT', "expectedAt" TIMESTAMP(3), "notes" TEXT, "createdById" TEXT NOT NULL,
  "approvedById" TEXT, "approvedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "PurchaseOrder_supplierId_status_idx" ON "PurchaseOrder" ("supplierId","status");
CREATE INDEX "PurchaseOrder_warehouseId_expectedAt_idx" ON "PurchaseOrder" ("warehouseId","expectedAt");
CREATE TABLE "PurchaseOrderItem" (
  "id" TEXT PRIMARY KEY, "purchaseOrderId" TEXT NOT NULL REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "orderedQuantity" INTEGER NOT NULL, "receivedQuantity" INTEGER NOT NULL DEFAULT 0, "unitCost" DECIMAL(14,4) NOT NULL,
  CONSTRAINT "PurchaseOrderItem_purchaseOrderId_productId_key" UNIQUE ("purchaseOrderId","productId")
);
CREATE TABLE "GoodsReceipt" (
  "id" TEXT PRIMARY KEY, "number" TEXT NOT NULL UNIQUE, "supplierDocumentNumber" TEXT,
  "purchaseOrderId" TEXT NOT NULL REFERENCES "PurchaseOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "receivingLocationId" TEXT NOT NULL, "status" "GoodsReceiptStatus" NOT NULL DEFAULT 'DRAFT', "idempotencyKey" TEXT NOT NULL UNIQUE,
  "createdById" TEXT NOT NULL, "postedById" TEXT, "postedAt" TIMESTAMP(3), "reversedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GoodsReceipt_purchaseOrderId_supplierDocumentNumber_key" UNIQUE ("purchaseOrderId","supplierDocumentNumber")
);
CREATE INDEX "GoodsReceipt_warehouseId_status_createdAt_idx" ON "GoodsReceipt" ("warehouseId","status","createdAt");
CREATE TABLE "GoodsReceiptItem" (
  "id" TEXT PRIMARY KEY, "receiptId" TEXT NOT NULL REFERENCES "GoodsReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "lotId" TEXT REFERENCES "InventoryLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "acceptedQuantity" INTEGER NOT NULL, "rejectedQuantity" INTEGER NOT NULL DEFAULT 0, "rejectionReason" TEXT, "unitCost" DECIMAL(14,4) NOT NULL
);
CREATE INDEX "GoodsReceiptItem_receiptId_productId_idx" ON "GoodsReceiptItem" ("receiptId","productId");
CREATE TABLE "CycleCount" (
  "id" TEXT PRIMARY KEY, "number" TEXT NOT NULL UNIQUE,
  "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" "CountStatus" NOT NULL DEFAULT 'DRAFT', "blindCount" BOOLEAN NOT NULL DEFAULT true, "assignedToId" TEXT,
  "createdById" TEXT NOT NULL, "reviewedById" TEXT, "postedById" TEXT, "startedAt" TIMESTAMP(3), "postedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "CycleCount_warehouseId_status_createdAt_idx" ON "CycleCount" ("warehouseId","status","createdAt");
CREATE TABLE "CycleCountLine" (
  "id" TEXT PRIMARY KEY, "cycleCountId" TEXT NOT NULL REFERENCES "CycleCount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "locationId" TEXT NOT NULL REFERENCES "WarehouseLocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "lotId" TEXT REFERENCES "InventoryLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "systemQuantity" INTEGER NOT NULL, "countedQuantity" INTEGER, "variance" INTEGER, "reasonCode" TEXT, "notes" TEXT, "countedById" TEXT, "countedAt" TIMESTAMP(3),
  CONSTRAINT "CycleCountLine_cycleCountId_locationId_productId_lotId_key" UNIQUE ("cycleCountId","locationId","productId","lotId")
);
CREATE INDEX "CycleCountLine_cycleCountId_variance_idx" ON "CycleCountLine" ("cycleCountId","variance");
CREATE TABLE "OrderFulfillment" (
  "id" TEXT PRIMARY KEY, "orderId" TEXT NOT NULL UNIQUE REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "status" "FulfillmentStatus" NOT NULL DEFAULT 'PENDING',
  "reservedById" TEXT, "reservedAt" TIMESTAMP(3), "pickedById" TEXT, "pickedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "OrderFulfillment_warehouseId_status_createdAt_idx" ON "OrderFulfillment" ("warehouseId","status","createdAt");
CREATE TABLE "FulfillmentAllocation" (
  "id" TEXT PRIMARY KEY, "fulfillmentId" TEXT NOT NULL REFERENCES "OrderFulfillment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "orderItemId" TEXT NOT NULL REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "locationId" TEXT NOT NULL REFERENCES "WarehouseLocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "lotId" TEXT REFERENCES "InventoryLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reservedQuantity" INTEGER NOT NULL, "pickedQuantity" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FulfillmentAllocation_fulfillmentId_orderItemId_locationId__key" UNIQUE ("fulfillmentId","orderItemId","locationId","lotId")
);
CREATE INDEX "FulfillmentAllocation_fulfillmentId_productId_idx" ON "FulfillmentAllocation" ("fulfillmentId","productId");
CREATE TABLE "DeliveryRun" (
  "id" TEXT PRIMARY KEY, "number" TEXT NOT NULL UNIQUE, "warehouseId" TEXT NOT NULL REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "driverId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "status" "DeliveryStatus" NOT NULL DEFAULT 'PLANNED',
  "loadedById" TEXT, "loadedAt" TIMESTAMP(3), "departedAt" TIMESTAMP(3), "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "DeliveryRun_warehouseId_status_createdAt_idx" ON "DeliveryRun" ("warehouseId","status","createdAt");
CREATE INDEX "DeliveryRun_driverId_status_idx" ON "DeliveryRun" ("driverId","status");
CREATE TABLE "DeliveryStop" (
  "id" TEXT PRIMARY KEY, "runId" TEXT NOT NULL REFERENCES "DeliveryRun"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "orderId" TEXT NOT NULL UNIQUE REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "sequence" INTEGER NOT NULL,
  "status" "DeliveryStatus" NOT NULL DEFAULT 'PLANNED', "recipientName" TEXT, "proofCode" TEXT, "signatureData" TEXT, "proofImageUrl" TEXT,
  "latitude" DECIMAL(10,7), "longitude" DECIMAL(10,7), "paymentMethod" "PaymentMethod", "amountCollected" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "failureReason" TEXT, "deliveredAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryStop_runId_sequence_key" UNIQUE ("runId","sequence")
);
CREATE INDEX "DeliveryStop_runId_status_idx" ON "DeliveryStop" ("runId","status");
CREATE TABLE "DeliveryItem" (
  "id" TEXT PRIMARY KEY, "stopId" TEXT NOT NULL REFERENCES "DeliveryStop"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "orderItemId" TEXT NOT NULL REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "loadedQuantity" INTEGER NOT NULL, "deliveredQuantity" INTEGER NOT NULL DEFAULT 0, "returnedQuantity" INTEGER NOT NULL DEFAULT 0, "damagedQuantity" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "DeliveryItem_stopId_orderItemId_key" UNIQUE ("stopId","orderItemId")
);
