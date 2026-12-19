import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { WarehouseLedgerReservationAdapter, type WarehouseReservation } from './warehouse-ledger-reservation';

const url = process.env.INVENTORY_TEST_DATABASE_URL;
const suite = process.env.RUN_INVENTORY_PG_TESTS === 'true' && url ? describe : describe.skip;
suite('warehouse ledger adapter (disposable PostgreSQL only)', () => {
  it('moves AVAILABLE to RESERVED atomically, audits both buckets, rejects replay conflicts and rolls back', async () => {
    const pool = new Pool({ connectionString: url, max: 5 });
    const schema = `inventory_ledger_${randomUUID().replaceAll('-', '')}`;
    const admin = await pool.connect();
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await admin.query(`CREATE TABLE "${schema}"."StockBalance" (id text PRIMARY KEY, "warehouseId" text NOT NULL, "locationId" text NOT NULL, "productId" text NOT NULL, "lotId" text, bucket text NOT NULL, quantity integer NOT NULL CHECK(quantity >= 0), version integer NOT NULL DEFAULT 0)`);
      await admin.query(`CREATE TABLE "${schema}"."StockMovement" ("warehouseId" text, "locationId" text, "productId" text, "lotId" text, type text, bucket text, quantity integer, "balanceBefore" integer, "balanceAfter" integer, "referenceType" text, "referenceId" text, "idempotencyKey" text UNIQUE, "actorId" text)`);
      await admin.query(`INSERT INTO "${schema}"."StockBalance" VALUES ('a','w','l','p',NULL,'AVAILABLE',5,0),('b','w','l','p',NULL,'RESERVED',0,0)`);
      const scoped = new Pool({ connectionString: url, options: `-c search_path=${schema}`, max: 5 });
      try {
        const adapter = new WarehouseLedgerReservationAdapter(scoped);
        const cmd = (id: string, key = id, units = 4): WarehouseReservation => ({ warehouseId: 'w', locationId: 'l', productId: 'p', lotId: null, units, reservationId: id, idempotencyKey: key, actorId: 'tester' });
        const snapshot = async () => ({
          balances: (await admin.query(`SELECT bucket,quantity FROM "${schema}"."StockBalance" ORDER BY bucket`)).rows,
          count: Number((await admin.query(`SELECT count(*) AS n FROM "${schema}"."StockMovement"`)).rows[0].n),
        });
        expect(await adapter.reserve(cmd('one'))).toBe('reserved');
        const after = await snapshot();
        expect(after).toEqual({ balances: [{ bucket: 'AVAILABLE', quantity: 1 }, { bucket: 'RESERVED', quantity: 4 }], count: 2 });
        expect(await adapter.reserve(cmd('one'))).toBe('already_reserved');
        await expect(adapter.reserve(cmd('other', 'one'))).rejects.toThrow('idempotency conflict');
        expect(await adapter.reserve(cmd('two'))).toBe('insufficient_stock');
        expect(await snapshot()).toEqual(after);
        await admin.query(`CREATE FUNCTION "${schema}".reject_movement() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected movement failure'; END $$`);
        await admin.query(`CREATE TRIGGER reject_movement BEFORE INSERT ON "${schema}"."StockMovement" FOR EACH ROW EXECUTE FUNCTION "${schema}".reject_movement()`);
        await expect(adapter.reserve(cmd('three', 'three', 1))).rejects.toThrow('injected movement failure');
        expect(await snapshot()).toEqual(after);
        await admin.query(`DROP TRIGGER reject_movement ON "${schema}"."StockMovement"`);
        const results = await Promise.all([adapter.reserve(cmd('four', 'four', 1)), adapter.reserve(cmd('five', 'five', 1))]);
        expect(results.sort()).toEqual(['insufficient_stock', 'reserved']);
        expect((await snapshot()).balances).toEqual([{ bucket: 'AVAILABLE', quantity: 0 }, { bucket: 'RESERVED', quantity: 5 }]);
      } finally { await scoped.end(); }
    } finally {
      try { await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); }
      finally { admin.release(); await pool.end(); }
    }
  }, 30000);
});
