CREATE TABLE "ShopFieldAgent" (
 "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE RESTRICT,
 "grantedBy" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "enabled" BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE "ShopFieldEnrollment" (
 "storeId" TEXT PRIMARY KEY REFERENCES "RetailerStore"("id") ON DELETE RESTRICT,
 "agentId" TEXT NOT NULL REFERENCES "ShopFieldAgent"("userId") ON DELETE RESTRICT,
 "photo" BYTEA NOT NULL CHECK (octet_length("photo") BETWEEN 1 AND 768000),
 "mime" TEXT NOT NULL CHECK ("mime" IN ('image/jpeg','image/png','image/webp')),
 "activationDigest" TEXT UNIQUE,
 "activationExpires" TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '24 hours',
 "activatedAt" TIMESTAMPTZ,
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 "bonusAmount" NUMERIC(12,2) CHECK ("bonusAmount" > 0),
 "approvedBy" TEXT REFERENCES "User"("id"),
 "approvedAt" TIMESTAMPTZ,
 "paidBy" TEXT REFERENCES "User"("id"),
 "paidAt" TIMESTAMPTZ,
 "payrollRef" TEXT,
 CHECK (("bonusAmount" IS NULL) = ("approvedAt" IS NULL)),
 CHECK (("paidAt" IS NULL) = ("payrollRef" IS NULL)),
 CHECK ("paidAt" IS NULL OR "approvedAt" IS NOT NULL)
);
CREATE INDEX ON "ShopFieldEnrollment" ("agentId", "createdAt");
CREATE FUNCTION activate_field_shop_after_password_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD."passwordHash" IS DISTINCT FROM NEW."passwordHash" THEN
   UPDATE "ShopFieldEnrollment" e SET "activatedAt" = NOW(), "activationDigest" = NULL
   FROM "RetailerStore" s WHERE s."id" = e."storeId" AND s."ownerId" = NEW."id" AND e."activatedAt" IS NULL;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER activate_field_shop_after_password_change AFTER UPDATE OF "passwordHash" ON "User" FOR EACH ROW EXECUTE FUNCTION activate_field_shop_after_password_change();
