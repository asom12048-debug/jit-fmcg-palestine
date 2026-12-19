-- EXPERIMENTAL, ISOLATED inventory adapter schema. Not part of production migrations.
-- Run only against a disposable test database. Do not apply to shared/production DB.
CREATE TABLE inventory_reservation_positions (
  item_id TEXT PRIMARY KEY,
  on_hand INTEGER NOT NULL CHECK (on_hand >= 0),
  reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= on_hand)
);
CREATE TABLE inventory_reservation_requests (
  reservation_id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES inventory_reservation_positions(item_id) ON DELETE RESTRICT,
  units INTEGER NOT NULL CHECK (units > 0),
  idempotency_key TEXT NOT NULL UNIQUE
);
