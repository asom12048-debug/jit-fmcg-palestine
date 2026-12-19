import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { describe, expect, it } from 'vitest';

const url = process.env.NULL_LOT_TEST_DATABASE_URL;
const suite = process.env.RUN_NULL_LOT_PG_TESTS === 'true' && url ? describe : describe.skip;

suite('NULL-lot migration rollback on disposable PostgreSQL', () => {
  it('rolls back both indexes atomically if the second identity contains duplicates', async () => {
    const parsed = new URL(url!);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) || !/^\/[a-z0-9_]+_test$/i.test(parsed.pathname)) throw new Error('Dedicated local _test database required');
    const pool = new pg.Pool({ connectionString: url, max: 2 });
    const schema = `null_lot_rb_${randomUUID().replaceAll('-', '')}`;
    const client = await pool.connect();
    try {
      const version = await client.query('SHOW server_version_num');
      if (Number(version.rows[0].server_version_num) < 150000) throw new Error('PostgreSQL 15+ required');
      await client.query(`CREATE SCHEMA "${schema}"`);
      await client.query(`CREATE TABLE "${schema}".balance (id text PRIMARY KEY, location_id text NOT NULL, product_id text NOT NULL, lot_id text, bucket text NOT NULL, quantity integer NOT NULL)`);
      await client.query(`CREATE TABLE "${schema}".allocation (id text PRIMARY KEY, fulfillment_id text NOT NULL, order_item_id text NOT NULL, location_id text NOT NULL, lot_id text)`);
      await client.query(`INSERT INTO "${schema}".balance VALUES ('b1','l','p',NULL,'AVAILABLE',5)`);
      await client.query(`INSERT INTO "${schema}".allocation VALUES ('a1','f','o','l',NULL),('a2','f','o','l',NULL)`);
      await client.query('BEGIN');
      try {
        await client.query(`CREATE UNIQUE INDEX balance_null_guard ON "${schema}".balance (location_id, product_id, lot_id, bucket) NULLS NOT DISTINCT`);
        await expect(client.query(`CREATE UNIQUE INDEX allocation_null_guard ON "${schema}".allocation (fulfillment_id, order_item_id, location_id, lot_id) NULLS NOT DISTINCT`)).rejects.toMatchObject({ code: '23505' });
      } finally {
        await client.query('ROLLBACK');
      }
      const indexes = await client.query('SELECT indexname FROM pg_indexes WHERE schemaname = $1 AND indexname IN ($2, $3)', [schema, 'balance_null_guard', 'allocation_null_guard']);
      expect(indexes.rows).toHaveLength(0);
      expect(Number((await client.query(`SELECT COUNT(*) AS n FROM "${schema}".allocation`)).rows[0].n)).toBe(2);
      expect(Number((await client.query(`SELECT SUM(quantity) AS n FROM "${schema}".balance`)).rows[0].n)).toBe(5);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
      client.release();
      await pool.end();
    }
  }, 30000);

  it('restores pre-migration index state without changing stock rows after an explicit index rollback', async () => {
    const parsed = new URL(url!);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) || !/^\/[a-z0-9_]+_test$/i.test(parsed.pathname)) throw new Error('Dedicated local _test database required');
    const pool = new pg.Pool({ connectionString: url, max: 2 });
    const schema = `null_lot_rb_${randomUUID().replaceAll('-', '')}`;
    const client = await pool.connect();
    try {
      const version = await client.query('SHOW server_version_num');
      if (Number(version.rows[0].server_version_num) < 150000) throw new Error('PostgreSQL 15+ required');
      await client.query(`CREATE SCHEMA "${schema}"`);
      await client.query(`CREATE TABLE "${schema}".balance (id text PRIMARY KEY, location_id text NOT NULL, product_id text NOT NULL, lot_id text, bucket text NOT NULL, quantity integer NOT NULL)`);
      await client.query(`CREATE TABLE "${schema}".allocation (id text PRIMARY KEY, fulfillment_id text NOT NULL, order_item_id text NOT NULL, location_id text NOT NULL, lot_id text)`);
      await client.query(`INSERT INTO "${schema}".balance VALUES ('b1','l','p',NULL,'AVAILABLE',7)`);
      await client.query(`INSERT INTO "${schema}".allocation VALUES ('a1','f','o','l',NULL)`);
      await client.query('BEGIN');
      await client.query(`CREATE UNIQUE INDEX balance_null_guard ON "${schema}".balance (location_id, product_id, lot_id, bucket) NULLS NOT DISTINCT`);
      await client.query(`CREATE UNIQUE INDEX allocation_null_guard ON "${schema}".allocation (fulfillment_id, order_item_id, location_id, lot_id) NULLS NOT DISTINCT`);
      await client.query('COMMIT');
      const active = await client.query('SELECT COUNT(*) AS n FROM pg_indexes WHERE schemaname = $1 AND indexname IN ($2,$3)', [schema, 'balance_null_guard', 'allocation_null_guard']);
      expect(Number(active.rows[0].n)).toBe(2);
      await client.query('BEGIN');
      await client.query(`DROP INDEX "${schema}".balance_null_guard`);
      await client.query(`DROP INDEX "${schema}".allocation_null_guard`);
      await client.query('COMMIT');
      const remaining = await client.query('SELECT COUNT(*) AS n FROM pg_indexes WHERE schemaname = $1 AND indexname IN ($2,$3)', [schema, 'balance_null_guard', 'allocation_null_guard']);
      expect(Number(remaining.rows[0].n)).toBe(0);
      expect(Number((await client.query(`SELECT SUM(quantity) AS n FROM "${schema}".balance`)).rows[0].n)).toBe(7);
      expect(Number((await client.query(`SELECT COUNT(*) AS n FROM "${schema}".allocation`)).rows[0].n)).toBe(1);
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
      client.release();
      await pool.end();
    }
  }, 30000);
});
