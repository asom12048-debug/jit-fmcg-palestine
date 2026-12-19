import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { describe, expect, it } from 'vitest';

const url = process.env.INVENTORY_TEST_DATABASE_URL;
const suite = process.env.RUN_INVENTORY_PG_TESTS === 'true' && url ? describe : describe.skip;

suite('fulfillment allocation SQL safety (disposable PostgreSQL only)', () => {
  it('rejects duplicate NULL-lot allocations and rolls back balance, movement and allocation together', async () => {
    const pool = new Pool({ connectionString: url, max: 3 });
    const schema = `allocation_probe_${randomUUID().replaceAll('-', '')}`;
    const client = await pool.connect();
    try {
      await client.query(`CREATE SCHEMA "${schema}"`);
      await client.query(`CREATE TABLE "${schema}".balance (id text PRIMARY KEY, quantity integer NOT NULL CHECK (quantity >= 0))`);
      await client.query(`CREATE TABLE "${schema}".movement (id text PRIMARY KEY, quantity integer NOT NULL)`);
      await client.query(`CREATE TABLE "${schema}".allocation (id text PRIMARY KEY, fulfillment_id text NOT NULL, order_item_id text NOT NULL, location_id text NOT NULL, lot_id text, reserved_quantity integer NOT NULL CHECK (reserved_quantity > 0), picked_quantity integer NOT NULL DEFAULT 0 CHECK (picked_quantity >= 0 AND picked_quantity <= reserved_quantity), UNIQUE NULLS NOT DISTINCT (fulfillment_id, order_item_id, location_id, lot_id))`);
      await client.query(`INSERT INTO "${schema}".balance VALUES ('available', 5), ('reserved', 0)`);
      const snapshot = async () => ({
        balances: (await client.query(`SELECT id, quantity FROM "${schema}".balance ORDER BY id`)).rows,
        movements: Number((await client.query(`SELECT count(*) AS n FROM "${schema}".movement`)).rows[0].n),
        allocations: Number((await client.query(`SELECT count(*) AS n FROM "${schema}".allocation`)).rows[0].n),
      });
      const initial = await snapshot();
      await client.query('BEGIN');
      try {
        await client.query(`UPDATE "${schema}".balance SET quantity=quantity-3 WHERE id='available'`);
        await client.query(`UPDATE "${schema}".balance SET quantity=quantity+3 WHERE id='reserved'`);
        await client.query(`INSERT INTO "${schema}".movement VALUES ('m1', -3), ('m2', 3)`);
        await client.query(`INSERT INTO "${schema}".allocation (id, fulfillment_id, order_item_id, location_id, lot_id, reserved_quantity) VALUES ('a1','f','o','l',NULL,3)`);
        // The duplicate NULL-lot allocation is rejected, aborting the whole transaction.
        await expect(client.query(`INSERT INTO "${schema}".allocation (id, fulfillment_id, order_item_id, location_id, lot_id, reserved_quantity) VALUES ('a2','f','o','l',NULL,3)`)).rejects.toMatchObject({ code: '23505' });
      } finally { await client.query('ROLLBACK'); }
      expect(await snapshot()).toEqual(initial);
      await expect(client.query(`INSERT INTO "${schema}".allocation (id, fulfillment_id, order_item_id, location_id, lot_id, reserved_quantity, picked_quantity) VALUES ('bad','f','o','l',NULL,2,3)`)).rejects.toMatchObject({ code: '23514' });
      expect(await snapshot()).toEqual(initial);
    } finally {
      try { await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); }
      finally { client.release(); await pool.end(); }
    }
  }, 30000);
});
