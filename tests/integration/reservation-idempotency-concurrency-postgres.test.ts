import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { claimReservationIdentity, completeReservationIdentity, type ReservationIdentityTx } from '../../src/modules/inventory/infrastructure/reservation-idempotency-store';

const enabled = process.env.RUN_DB_TESTS === 'true';
const suite = enabled ? describe : describe.skip;
function dedicatedUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error('Dedicated local PostgreSQL _test database required');
  return url.href;
}
const base = { orderId: 'order-1', warehouseId: 'warehouse-1', actorId: 'actor-1', idempotencyKey: 'key-1', items: [{ orderItemId: 'item-1', productId: 'product-1', quantity: 2 }] };

suite('durable reservation idempotency: independent concurrent PostgreSQL transactions', () => {
  it('serializes identical replay, rejects key and payload conflicts, and rolls back failed claims', async () => {
    const pool = new pg.Pool({ connectionString: dedicatedUrl(), max: 5, connectionTimeoutMillis: 5000 });
    const schema = `reservation_test_${randomUUID().replaceAll('-', '')}`;
    const admin = await pool.connect();
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await admin.query(`CREATE TABLE "${schema}"."ReservationIdempotency" ("idempotencyKey" text PRIMARY KEY, "orderId" text NOT NULL UNIQUE, "warehouseId" text NOT NULL, "actorId" text NOT NULL, "fingerprint" char(64) NOT NULL, "fulfillmentId" text UNIQUE)`);
      const inTransaction = async <T>(identity: typeof base, action: (tx: ReservationIdentityTx) => Promise<T>): Promise<T> => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
          await client.query(`SET LOCAL search_path TO "${schema}"`);
          const tagged = (query: TemplateStringsArray, values: unknown[]) => ({ text: query.reduce((sql, fragment, index) => sql + (index ? `$${index}` : '') + fragment, ''), values });
          const tx: ReservationIdentityTx = {
            $executeRaw: async (query, ...values) => (await client.query(tagged(query, values))).rowCount ?? 0,
            $queryRaw: async <R>(query: TemplateStringsArray, ...values: unknown[]): Promise<R> => (await client.query(tagged(query, values))).rows as R,
          };
          const result = await action(tx);
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally { client.release(); }
      };
      const first = await inTransaction(base, async tx => {
        expect(await claimReservationIdentity(tx, base)).toEqual({ kind: 'new' });
        await completeReservationIdentity(tx, base, 'fulfillment-1');
        return 'committed';
      });
      expect(first).toBe('committed');
      const concurrent = await Promise.allSettled(Array.from({ length: 3 }, () => inTransaction(base, tx => claimReservationIdentity(tx, base))));
      expect(concurrent.every(result => result.status === 'fulfilled' && result.value.kind === 'replay' && result.value.fulfillmentId === 'fulfillment-1')).toBe(true);
      await expect(inTransaction({ ...base, items: [{ ...base.items[0], quantity: 3 }] }, tx => claimReservationIdentity(tx, { ...base, items: [{ ...base.items[0], quantity: 3 }] }))).rejects.toThrow('idempotency conflict');
      await expect(inTransaction({ ...base, orderId: 'order-2' }, tx => claimReservationIdentity(tx, { ...base, orderId: 'order-2' }))).rejects.toThrow('idempotency conflict');
      await expect(inTransaction({ ...base, idempotencyKey: 'key-2' }, tx => claimReservationIdentity(tx, { ...base, idempotencyKey: 'key-2' }))).rejects.toThrow('idempotency conflict');
      const failed = { ...base, orderId: 'order-rollback', idempotencyKey: 'key-rollback' };
      await expect(inTransaction(failed, async tx => {
        expect(await claimReservationIdentity(tx, failed)).toEqual({ kind: 'new' });
        throw new Error('injected stock write failure');
      })).rejects.toThrow('injected stock write failure');
      const result = await inTransaction(failed, tx => claimReservationIdentity(tx, failed));
      expect(result).toEqual({ kind: 'new' });
      const count = await admin.query(`SELECT count(*)::int AS count FROM "${schema}"."ReservationIdempotency"`);
      expect(count.rows[0].count).toBe(2);
    } finally {
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
      admin.release();
      await pool.end();
    }
  }, 30000);
});
