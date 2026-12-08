CREATE TABLE "StorefrontSettings" ("id" INTEGER PRIMARY KEY CHECK ("id" = 1), "brand" TEXT NOT NULL, "headline" TEXT NOT NULL, "catalogTitle" TEXT NOT NULL, "offersTitle" TEXT NOT NULL);
CREATE TABLE "StorefrontProduct" ("productId" TEXT PRIMARY KEY REFERENCES "Product"("id") ON DELETE CASCADE, "displayName" TEXT, "productType" TEXT, "offerLabel" TEXT, "offerEnabled" BOOLEAN NOT NULL DEFAULT true);

CREATE OR REPLACE FUNCTION capture_order_item_print_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "OrderItemPrintSnapshot" ("orderItemId", "name", "sku", "brand", "unitSize")
  SELECT NEW."id", COALESCE(s."displayName", p."name"), p."sku", p."brand", p."unitSize"
  FROM "Product" p LEFT JOIN "StorefrontProduct" s ON s."productId" = p."id" WHERE p."id" = NEW."productId";
  RETURN NEW;
END;
$$;
