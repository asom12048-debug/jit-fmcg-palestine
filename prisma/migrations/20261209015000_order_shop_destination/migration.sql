CREATE TABLE "OrderShopDestination" (
  "orderId" TEXT PRIMARY KEY REFERENCES "Order"("id") ON DELETE CASCADE,
  "shopName" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "zone" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL CHECK ("latitude" BETWEEN -90 AND 90),
  "longitude" DOUBLE PRECISION NOT NULL CHECK ("longitude" BETWEEN -180 AND 180)
);
CREATE FUNCTION capture_order_shop_destination() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "OrderShopDestination" ("orderId", "shopName", "city", "zone", "address", "latitude", "longitude")
  SELECT NEW."id", s."shopName", s."city", s."zone", COALESCE(s."address", ''), p."latitude", p."longitude"
  FROM "RetailerStore" s JOIN "RetailerPhoneAccount" p ON p."userId" = s."ownerId"
  WHERE s."id" = NEW."retailerId";
  RETURN NEW;
END;
$$;
CREATE TRIGGER "capture_order_shop_destination" AFTER INSERT ON "Order" FOR EACH ROW EXECUTE FUNCTION capture_order_shop_destination();
