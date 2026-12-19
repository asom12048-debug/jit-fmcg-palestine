import { reserveStock, type StockPosition } from '../domain/stock';
import type { InventoryItemId, InventoryReservationId } from '../contracts/public';

export type ReserveStockCommand = Readonly<{
  itemId: InventoryItemId;
  reservationId: InventoryReservationId;
  units: number;
  idempotencyKey: string;
}>;

export type ReservationOutcome = Readonly<{
  reservationId: InventoryReservationId;
  status: 'reserved' | 'already_reserved' | 'insufficient_stock';
}>;

/**
 * Implementations MUST serialize competing reservations for the same stock row,
 * enforce a unique reservation/idempotency key and commit the stock update and
 * reservation record in the same database transaction. The domain layer does
 * not perform I/O and cannot provide these guarantees on its own.
 */
export interface InventoryReservationPort {
  transact<T>(work: (transaction: InventoryReservationTransaction) => Promise<T>): Promise<T>;
}
export interface InventoryReservationTransaction {
  findExisting(command: ReserveStockCommand): Promise<ReservationOutcome | null>;
  loadLocked(itemId: InventoryItemId): Promise<StockPosition>;
  saveReservation(command: ReserveStockCommand, next: StockPosition): Promise<void>;
}

export async function reserveInventory(command: ReserveStockCommand, port: InventoryReservationPort): Promise<ReservationOutcome> {
  if (!command.idempotencyKey.trim()) throw new RangeError('idempotencyKey is required');
  if (!Number.isSafeInteger(command.units) || command.units <= 0) throw new RangeError('units must be a positive safe integer');
  return port.transact(async transaction => {
    const existing = await transaction.findExisting(command);
    if (existing) return { reservationId: existing.reservationId, status: 'already_reserved' };
    const position = await transaction.loadLocked(command.itemId);
    let next: StockPosition;
    try { next = reserveStock(position, command.units).position; }
    catch (error) {
      if (error instanceof RangeError && error.message === 'insufficient available stock') {
        return { reservationId: command.reservationId, status: 'insufficient_stock' };
      }
      throw error;
    }
    await transaction.saveReservation(command, next);
    return { reservationId: command.reservationId, status: 'reserved' };
  });
}
