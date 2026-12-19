import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { reserveInventory, type ReserveStockCommand } from '../application/reserve-stock';
import type { InventoryItemId, InventoryReservationId } from '../contracts/public';
import { PostgresInventoryReservationPort } from './postgres-reservation';

const url = process.env.INVENTORY_TEST_DATABASE_URL;
const suite = process.env.RUN_INVENTORY_PG_TESTS === 'true' && url ? describe : describe.skip;
const itemId = 'sku-rollback' as InventoryItemId;
const command = (reservationId: string, idempotencyKey = reservationId, units = 3): ReserveStockCommand => ({
  itemId,
  reservationId: reservationId as InventoryReservationId,
  idempotencyKey,
  units,
});

suite('inventory PostgreSQL rollback and idempotency (disposable DB only)', () => {
  it('rolls back the balance update when reservation insert fails, and rejects conflicting payloads', async () => {
    const pool = new Pool({ connectionString: url, max: 5 });
    const schema = `inventory_probe_${randomUUID().replaceAll('-', '')}`;
    const admin = await pool.connect();
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await admin.query(`CREATE TABLE "${schema}".inventory_reservation_positions (item_id text PRIMARY KEY, on_hand integer NOT NULL CHECK (on_hand >= 0), reserved integer NOT NULL CHECK (reserved >= 0 AND reserved <= on_hand))`);
      await admin.query(`CREATE TABLE "${schema}".inventory_reservation_requests (reservation_id text PRIMARY KEY, item_id text NOT NULL REFERENCES "${schema}".inventory_reservation_positions(item_id), units integer NOT NULL CHECK (units > 0), idempotency_key text NOT NULL UNIQUE)`);
      await admin.query(`INSERT INTO "${schema}".inventory_reservation_positions VALUES ($1, 10, 0)`, [itemId]);
      const scoped = new Pool({ connectionString: url, max: 5, options: `-c search_path=${schema}` });
      try {
        const port = new PostgresInventoryReservationPort(scoped);
        const balances = async () => {
          const balance = await admin.query(`SELECT on_hand, reserved FROM "${schema}".inventory_reservation_positions WHERE item_id = $1`, [itemId]);
          const requests = await admin.query(`SELECT count(*)::integer AS total FROM "${schema}".inventory_reservation_requests`);
          return { onHand: balance.rows[0].on_hand as number, reserved: balance.rows[0].reserved as number, requests: requests.rows[0].total as number };
        };
        // Force the second SQL statement in saveReservation to fail after UPDATE.
        await admin.query(`CREATE FUNCTION "${schema}".reject_reservation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected reservation failure'; END $$`);
        await admin.query(`CREATE TRIGGER reject_insert BEFORE INSERT ON "${schema}".inventory_reservation_requests FOR EACH ROW EXECUTE FUNCTION "${schema}".reject_reservation()`);
        await expect(reserveInventory(command('rollback'), port)).rejects.toThrow(/injected reservation failure/);
        expect(await balances()).toEqual({ onHand: 10, reserved: 0, requests: 0 });
        await admin.query(`DROP TRIGGER reject_insert ON "${schema}".inventory_reservation_requests`);

        await expect(reserveInventory(command('first', 'shared-key'), port)).resolves.toMatchObject({ status: 'reserved' });
        await expect(reserveInventory(command('first', 'shared-key'), port)).resolves.toMatchObject({ status: 'already_reserved' });
        expect(await balances()).toEqual({ onHand: 10, reserved: 3, requests: 1 });
        await expect(reserveInventory(command('second', 'shared-key'), port)).rejects.toThrow(/idempotency conflict/);
        await expect(reserveInventory(command('first', 'shared-key', 4), port)).rejects.toThrow(/idempotency conflict/);
        expect(await balances()).toEqual({ onHand: 10, reserved: 3, requests: 1 });

        const concurrent = await Promise.allSettled([
          reserveInventory(command('race-a', 'race-key'), port),
          reserveInventory(command('race-b', 'race-key'), port),
        ]);
        expect(concurrent.filter(r => r.status === 'fulfilled')).toHaveLength(1);
        expect(concurrent.filter(r => r.status === 'rejected')).toHaveLength(1);
        expect(await balances()).toEqual({ onHand: 10, reserved: 6, requests: 2 });
      } finally {
        await scoped.end();
      }
    } finally {
      try { await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); }
      finally { admin.release(); await pool.end(); }
    }
  }, 30000);
});
