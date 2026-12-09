CREATE TABLE "AccountingAudit" (
 "action" TEXT NOT NULL CHECK ("action" IN ('RECEIVABLE_PAYMENT', 'SHIFT_SETTLED')),
 "movementId" TEXT NOT NULL,
 "resourceId" TEXT NOT NULL,
 "actorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "actorRole" TEXT NOT NULL CHECK ("actorRole" IN ('ADMIN', 'ACCOUNTANT')),
 "amount" NUMERIC(14,2) NOT NULL CHECK ("amount" >= 0),
 "beforeAmount" NUMERIC NOT NULL,
 "afterAmount" NUMERIC NOT NULL,
 "reference" TEXT,
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY ("action", "movementId")
);
CREATE INDEX ON "AccountingAudit" ("createdAt" DESC, "action", "movementId");
CREATE INDEX ON "AccountingAudit" ("actorId", "createdAt" DESC, "action", "movementId");

CREATE FUNCTION capture_receivable_payment_audit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
 actor_role TEXT;
 balance_after NUMERIC;
BEGIN
 SELECT "role"::text INTO STRICT actor_role FROM "User" WHERE "id" = NEW."recordedById";
 SELECT remaining INTO STRICT balance_after FROM "AccountingReceivable" WHERE "id" = NEW."orderId" AND eligible;
 INSERT INTO "AccountingAudit" ("action", "movementId", "resourceId", "actorId", "actorRole", "amount", "beforeAmount", "afterAmount", "reference")
 VALUES ('RECEIVABLE_PAYMENT', NEW."id"::text, NEW."orderId", NEW."recordedById", actor_role, NEW."amount", balance_after + NEW."amount", balance_after, NEW."reference");
 RETURN NEW;
END;
$$;
CREATE TRIGGER record_receivable_payment_audit AFTER INSERT ON "ReceivablePayment"
FOR EACH ROW EXECUTE FUNCTION capture_receivable_payment_audit();

CREATE FUNCTION protect_accounting_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Accounting audit entries cannot be changed or deleted';
END;
$$;
CREATE TRIGGER protect_accounting_audit_entries BEFORE UPDATE OR DELETE ON "AccountingAudit"
FOR EACH ROW EXECUTE FUNCTION protect_accounting_audit();
