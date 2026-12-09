CREATE TABLE "ReceivablePayment" (
 "id" UUID PRIMARY KEY,
 "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE RESTRICT,
 "recordedById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "amount" NUMERIC(14,2) NOT NULL CHECK ("amount" > 0),
 "method" TEXT NOT NULL CHECK ("method" IN ('CASH','BANK_TRANSFER')),
 "reference" TEXT NOT NULL CHECK (char_length("reference") BETWEEN 2 AND 100),
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE ("orderId", "reference")
);
CREATE INDEX ON "ReceivablePayment" ("orderId", "createdAt" DESC, "id" DESC);

CREATE VIEW "AccountingReceivable" AS
 SELECT o."id", o."retailerId", s."shopName" AS shop, o."deliveredAt",
        o."finalPayableCod" AS original,
        COALESCE(p.paid, 0.00) AS paid,
        o."finalPayableCod" - COALESCE(p.paid, 0.00) AS remaining,
        (d."id" IS NULL OR COALESCE((d."status" = 'DELIVERED' AND d."paymentMethod" = 'CREDIT'
          AND d."amountCollected" = 0 AND NOT EXISTS (
           SELECT 1 FROM "OrderItem" i LEFT JOIN "DeliveryItem" di ON di."stopId" = d."id" AND di."orderItemId" = i."id"
           WHERE i."orderId" = o."id" AND COALESCE(di."deliveredQuantity", 0) <> i."quantity"
          )), false)) AND o."deliveredAt" IS NOT NULL AS eligible
 FROM "Order" o
 JOIN "RetailerStore" s ON s."id" = o."retailerId"
 LEFT JOIN "DeliveryStop" d ON d."orderId" = o."id"
 LEFT JOIN LATERAL (SELECT SUM("amount") AS paid FROM "ReceivablePayment" WHERE "orderId" = o."id") p ON TRUE
 WHERE o."status" = 'DELIVERED_CREDIT';
