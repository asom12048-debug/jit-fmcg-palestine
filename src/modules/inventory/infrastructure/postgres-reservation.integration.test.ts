import { describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { reserveInventory, type ReserveStockCommand } from '../application/reserve-stock';
import { PostgresInventoryReservationPort } from './postgres-reservation';
import type { InventoryItemId, InventoryReservationId } from '../contracts/public';

// Explicit opt-in only. The supplied database MUST be disposable and dedicated
// to this test: this suite creates isolated temporary tables per connection.
const url = process.env.INVENTORY_TEST_DATABASE_URL;
const enabled = process.env.RUN_INVENTORY_PG_TESTS === 'true' && Boolean(url);
const suite = enabled ? describe : describe.skip;

suite('PostgreSQL inventory reservation concurrency (dedicated DB only)', () => {
  it('serializes competing requests, rejects oversell, and deduplicates retries', async () => {
    const pool = new Pool({ connectionString: url, max: 5 });
    const schema = `inventory_probe_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    // Dedicated test database required. The schema is created and removed in finally.
    const admin = await pool.connect();
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await admin.query(`CREATE TABLE "${schema}".inventory_reservation_positions (item_id text PRIMARY KEY, on_hand integer NOT NULL CHECK (on_hand >= 0), reserved integer NOT NULL CHECK (reserved >= 0 AND reserved <= on_hand))`);
      await admin.query(`CREATE TABLE "${schema}".inventory_reservation_requests (reservation_id text PRIMARY KEY, item_id text NOT NULL REFERENCES "${schema}".inventory_reservation_positions(item_id), units integer NOT NULL CHECK (units > 0), idempotency_key text NOT NULL UNIQUE)`);
      await admin.query(`INSERT INTO "${schema}".inventory_reservation_positions VALUES ('sku-1', 5, 0)`);
      // Each transaction gets its own connection and its own search_path.
      const scoped = new Pool({ connectionString: url, max: 5, options: `-c search_path=${schema}` });
      try {
        const port = new PostgresInventoryReservationPort(scoped);
        const cmd = (id: string): ReserveStockCommand => ({ itemId: 'sku-1' as InventoryItemId, reservationId: id as InventoryReservationId, units: 4, idempotencyKey: id });
        const results = await Promise.all([reserveInventory(cmd('a'), port), reserveInventory(cmd('b'), port)]);
        expect(results.map(r => r.status).sort()).toEqual(['insufficient_stock', 'reserved']);
        const winner = results[0].status === 'reserved' ? 'a' : 'b';
        expect((await reserveInventory(cmd(winner), port)).status).toBe('already_reserved');
        const state = await admin.query(`SELECT reserved FROM "${schema}".inventory_reservation_positions WHERE item_id = 'sku-1'`);
        expect(state.rows[0].reserved).toBe(4);
        const rows = await admin.query(`SELECT count(*)::integer AS count FROM "${schema}".inventory_reservation_requests`);
        expect(rows.rows[0].count).toBe(1);
      } finally { await scoped.end(); }
    } finally {
      try { await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); } finally { admin.release(); await pool.end(); }
    }
  }, 30000);
});
