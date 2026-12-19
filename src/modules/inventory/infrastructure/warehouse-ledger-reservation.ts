import type { Pool } from 'pg';

/** Experimental adapter against the existing StockBalance/StockMovement column shape.
 * Not wired into Orders. Caller supplies a disposable schema or a reviewed migration.
 * One reservation targets an explicit warehouse/location/product/lot balance pair.
 */
export type WarehouseReservation = Readonly<{
  warehouseId: string; locationId: string; productId: string; lotId: string | null;
  units: number; reservationId: string; idempotencyKey: string; actorId: string;
}>;
export type WarehouseReservationResult = 'reserved' | 'already_reserved' | 'insufficient_stock';

export class WarehouseLedgerReservationAdapter {
  constructor(private readonly pool: Pool) {}

  async reserve(command: WarehouseReservation): Promise<WarehouseReservationResult> {
    if (!Number.isSafeInteger(command.units) || command.units <= 0 || command.units > 2147483647) throw new RangeError('units must be a positive PostgreSQL integer');
    for (const value of [command.warehouseId, command.locationId, command.productId, command.reservationId, command.idempotencyKey, command.actorId]) {
      if (!value.trim()) throw new RangeError('reservation identifiers must not be empty');
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      try {
        // Lock the request namespace before checking for an existing movement.
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [command.idempotencyKey]);
        const existing = await client.query<{ referenceId: string; productId: string; locationId: string; warehouseId: string; lotId: string | null; quantity: number; actorId: string }>(
          'SELECT "referenceId", "productId", "locationId", "warehouseId", "lotId", quantity, "actorId" FROM "StockMovement" WHERE "idempotencyKey" = $1', [command.idempotencyKey],
        );
        if (existing.rows.length) {
          const row = existing.rows[0];
          if (row.referenceId !== command.reservationId || row.productId !== command.productId || row.locationId !== command.locationId || row.warehouseId !== command.warehouseId || row.lotId !== command.lotId || row.quantity !== command.units || row.actorId !== command.actorId) throw new Error('idempotency conflict');
          await client.query('COMMIT');
          return 'already_reserved';
        }
        // Lock both bucket rows in stable ID order. Never synthesize missing rows here.
        const rows = await client.query<{ id: string; bucket: string; quantity: number; version: number }>(
          'SELECT id, bucket, quantity, version FROM "StockBalance" WHERE "warehouseId"=$1 AND "locationId"=$2 AND "productId"=$3 AND "lotId" IS NOT DISTINCT FROM $4 AND bucket IN (\'AVAILABLE\',\'RESERVED\') ORDER BY id FOR UPDATE',
          [command.warehouseId, command.locationId, command.productId, command.lotId],
        );
        if (rows.rows.length !== 2 || new Set(rows.rows.map(row => row.bucket)).size !== 2) throw new Error('missing or ambiguous stock bucket rows');
        const available = rows.rows.find(row => row.bucket === 'AVAILABLE')!;
        const reserved = rows.rows.find(row => row.bucket === 'RESERVED')!;
        if (!Number.isSafeInteger(available.quantity) || !Number.isSafeInteger(reserved.quantity) || available.quantity < 0 || reserved.quantity < 0) throw new Error('invalid stock balance');
        if (available.quantity < command.units) { await client.query('COMMIT'); return 'insufficient_stock'; }
        if (reserved.quantity + command.units > 2147483647) throw new RangeError('reserved stock exceeds PostgreSQL integer range');
        const decrement = await client.query('UPDATE "StockBalance" SET quantity=$2, version=version+1 WHERE id=$1 AND version=$3', [available.id, available.quantity - command.units, available.version]);
        const increment = await client.query('UPDATE "StockBalance" SET quantity=$2, version=version+1 WHERE id=$1 AND version=$3', [reserved.id, reserved.quantity + command.units, reserved.version]);
        if (decrement.rowCount !== 1 || increment.rowCount !== 1) throw new Error('concurrent stock balance modification');
        // Two signed movements provide an audit trail for each affected bucket.
        for (const [bucket, before, after, quantity, suffix] of [
          ['AVAILABLE', available.quantity, available.quantity - command.units, -command.units, ':available'],
          ['RESERVED', reserved.quantity, reserved.quantity + command.units, command.units, ':reserved'],
        ] as const) {
          await client.query('INSERT INTO "StockMovement" ("warehouseId", "locationId", "productId", "lotId", type, bucket, quantity, "balanceBefore", "balanceAfter", "referenceType", "referenceId", "idempotencyKey", "actorId") VALUES ($1,$2,$3,$4,\'RESERVATION\',$5,$6,$7,$8,\'INVENTORY_RESERVATION\',$9,$10,$11)',
            [command.warehouseId, command.locationId, command.productId, command.lotId, bucket, quantity, before, after, command.reservationId, command.idempotencyKey + suffix, command.actorId]);
        }
        await client.query('COMMIT');
        return 'reserved';
      } catch (error) { await client.query('ROLLBACK'); throw error; }
    } finally { client.release(); }
  }
}
