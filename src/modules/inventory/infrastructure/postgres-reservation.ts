import type { Pool, PoolClient } from 'pg';
import type { InventoryItemId, InventoryReservationId } from '../contracts/public';
import type { InventoryReservationPort, InventoryReservationTransaction, ReserveStockCommand, ReservationOutcome } from '../application/reserve-stock';
import type { StockPosition } from '../domain/stock';

/** Experimental adapter for the isolated inventory_reservation_* tables only.
 * It does not operate on the existing StockBalance/StockMovement warehouse ledger.
 * The caller must provision the reviewed SQL schema before using it.
 */
export class PostgresInventoryReservationPort implements InventoryReservationPort {
  constructor(private readonly pool: Pool) {}

  async transact<T>(work: (transaction: InventoryReservationTransaction) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      try {
        const result = await work(new PostgresInventoryReservationTransaction(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    } finally {
      client.release();
    }
  }
}

class PostgresInventoryReservationTransaction implements InventoryReservationTransaction {
  constructor(private readonly client: PoolClient) {}

  async findExisting(command: ReserveStockCommand): Promise<ReservationOutcome | null> {
    // Lock the idempotency namespace before checking. This serializes concurrent
    // requests sharing a key, including when the reservation row does not exist yet.
    await this.client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [command.idempotencyKey]);
    const result = await this.client.query<{ reservation_id: string; item_id: string; units: number; idempotency_key: string }>(
      'SELECT reservation_id, item_id, units, idempotency_key FROM inventory_reservation_requests WHERE reservation_id = $1 OR idempotency_key = $2 FOR UPDATE',
      [command.reservationId, command.idempotencyKey],
    );
    const row = result.rows[0];
    if (!row) return null;
    if (row.reservation_id !== command.reservationId || row.item_id !== command.itemId || row.units !== command.units || row.idempotency_key !== command.idempotencyKey) {
      throw new Error('idempotency conflict: reservation payload differs');
    }
    return { reservationId: row.reservation_id as InventoryReservationId, status: 'reserved' };
  }

  async loadLocked(itemId: InventoryItemId): Promise<StockPosition> {
    const result = await this.client.query<{ on_hand: number; reserved: number }>(
      'SELECT on_hand, reserved FROM inventory_reservation_positions WHERE item_id = $1 FOR UPDATE', [itemId],
    );
    if (result.rowCount !== 1) throw new Error('inventory position missing');
    return { onHand: result.rows[0].on_hand, reserved: result.rows[0].reserved };
  }

  async saveReservation(command: ReserveStockCommand, next: StockPosition): Promise<void> {
    const updated = await this.client.query(
      'UPDATE inventory_reservation_positions SET reserved = $2 WHERE item_id = $1 AND on_hand >= $2 AND reserved <= $2',
      [command.itemId, next.reserved],
    );
    if (updated.rowCount !== 1) throw new Error('inventory position update rejected');
    await this.client.query(
      'INSERT INTO inventory_reservation_requests (reservation_id, item_id, units, idempotency_key) VALUES ($1, $2, $3, $4)',
      [command.reservationId, command.itemId, command.units, command.idempotencyKey],
    );
  }
}
