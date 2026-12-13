-- Defense-in-depth constraints for warehouse and inventory accounting.
-- NOT VALID avoids blocking deployment on historical rows while PostgreSQL still
-- enforces every constraint for new and changed rows. A controlled production
-- validation can follow after historical-data verification.

ALTER TABLE "ProductUnit"
  ADD CONSTRAINT "ProductUnit_baseQuantity_positive" CHECK ("baseQuantity" > 0) NOT VALID;

ALTER TABLE "InventoryLot"
  ADD CONSTRAINT "InventoryLot_unitCost_nonnegative" CHECK ("unitCost" >= 0) NOT VALID;

ALTER TABLE "StockBalance"
  ADD CONSTRAINT "StockBalance_quantity_nonnegative" CHECK ("quantity" >= 0) NOT VALID,
  ADD CONSTRAINT "StockBalance_version_nonnegative" CHECK ("version" >= 0) NOT VALID;

ALTER TABLE "StockMovement"
  ADD CONSTRAINT "StockMovement_balanceBefore_nonnegative" CHECK ("balanceBefore" >= 0) NOT VALID,
  ADD CONSTRAINT "StockMovement_balanceAfter_nonnegative" CHECK ("balanceAfter" >= 0) NOT VALID,
  ADD CONSTRAINT "StockMovement_balance_arithmetic" CHECK ("balanceAfter" = "balanceBefore" + "quantity") NOT VALID,
  ADD CONSTRAINT "StockMovement_reference_nonempty" CHECK (length(btrim("referenceType")) > 0 AND length(btrim("referenceId")) > 0) NOT VALID,
  ADD CONSTRAINT "StockMovement_actor_nonempty" CHECK (length(btrim("actorId")) > 0) NOT VALID;

ALTER TABLE "PurchaseOrderItem"
  ADD CONSTRAINT "PurchaseOrderItem_orderedQuantity_positive" CHECK ("orderedQuantity" > 0) NOT VALID,
  ADD CONSTRAINT "PurchaseOrderItem_receivedQuantity_bounded" CHECK ("receivedQuantity" >= 0 AND "receivedQuantity" <= "orderedQuantity") NOT VALID,
  ADD CONSTRAINT "PurchaseOrderItem_unitCost_nonnegative" CHECK ("unitCost" >= 0) NOT VALID;

ALTER TABLE "GoodsReceiptItem"
  ADD CONSTRAINT "GoodsReceiptItem_acceptedQuantity_nonnegative" CHECK ("acceptedQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "GoodsReceiptItem_rejectedQuantity_nonnegative" CHECK ("rejectedQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "GoodsReceiptItem_nonempty" CHECK ("acceptedQuantity" + "rejectedQuantity" > 0) NOT VALID,
  ADD CONSTRAINT "GoodsReceiptItem_unitCost_nonnegative" CHECK ("unitCost" >= 0) NOT VALID,
  ADD CONSTRAINT "GoodsReceiptItem_rejection_reason" CHECK ("rejectedQuantity" = 0 OR length(btrim("rejectionReason")) > 0) NOT VALID;

ALTER TABLE "CycleCountLine"
  ADD CONSTRAINT "CycleCountLine_systemQuantity_nonnegative" CHECK ("systemQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "CycleCountLine_countedQuantity_nonnegative" CHECK ("countedQuantity" IS NULL OR "countedQuantity" >= 0) NOT VALID,
  ADD CONSTRAINT "CycleCountLine_variance_arithmetic" CHECK ("variance" IS NULL OR ("countedQuantity" IS NOT NULL AND "variance" = "countedQuantity" - "systemQuantity")) NOT VALID;
