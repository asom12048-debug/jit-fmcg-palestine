-- REVIEW-ONLY: apply in an approved separate migration after rehearsal.
-- No existing fulfillment rows are backfilled here. Cutover must reject legacy rows without a trusted identity.
CREATE TABLE "ReservationIdempotency" (
  "idempotencyKey" TEXT NOT NULL PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "warehouseId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "fingerprint" CHAR(64) NOT NULL,
  "fulfillmentId" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "ReservationIdempotency_order_unique" UNIQUE ("orderId"),
  CONSTRAINT "ReservationIdempotency_fulfillment_unique" UNIQUE ("fulfillmentId"),
  CONSTRAINT "ReservationIdempotency_fingerprint_shape" CHECK ("fingerprint" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "ReservationIdempotency_key_nonempty" CHECK (length(trim("idempotencyKey")) > 0)
);
