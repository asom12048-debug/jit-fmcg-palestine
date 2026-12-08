CREATE TABLE "OrderItemPrintSnapshot" (
  "orderItemId" TEXT PRIMARY KEY REFERENCES "OrderItem"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "brand" TEXT,
  "unitSize" TEXT NOT NULL
);

CREATE FUNCTION capture_order_item_print_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "OrderItemPrintSnapshot" ("orderItemId", "name", "sku", "brand", "unitSize")
  SELECT NEW."id", "name", "sku", "brand", "unitSize" FROM "Product" WHERE "id" = NEW."productId";
  RETURN NEW;
END;
$$;

CREATE TRIGGER order_item_print_snapshot AFTER INSERT ON "OrderItem"
FOR EACH ROW EXECUTE FUNCTION capture_order_item_print_snapshot();
