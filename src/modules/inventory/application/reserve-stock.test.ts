import { describe, expect, it, vi } from 'vitest';
import { reserveInventory, type InventoryReservationPort, type ReserveStockCommand } from './reserve-stock';
import type { InventoryItemId, InventoryReservationId } from '../contracts/public';

const command: ReserveStockCommand = {
  itemId: 'sku-1' as InventoryItemId,
  reservationId: 'reservation-1' as InventoryReservationId,
  units: 3,
  idempotencyKey: 'request-1',
};

function fixture(onHand: number, reserved: number, existing = false) {
  const saveReservation = vi.fn(async () => {});
  const loadLocked = vi.fn(async () => ({ onHand, reserved }));
  const findExisting = vi.fn(async () => existing ? { reservationId: command.reservationId, status: 'reserved' as const } : null);
  const transact = vi.fn(async <T>(work: (tx: { findExisting: typeof findExisting; loadLocked: typeof loadLocked; saveReservation: typeof saveReservation }) => Promise<T>) => work({ findExisting, loadLocked, saveReservation }));
  return { port: { transact } as InventoryReservationPort, transact, saveReservation, loadLocked, findExisting };
}

describe('reserveInventory', () => {
  it('persists reserved balance inside transaction port', async () => {
    const f = fixture(10, 2);
    await expect(reserveInventory(command, f.port)).resolves.toEqual({ reservationId: command.reservationId, status: 'reserved' });
    expect(f.transact).toHaveBeenCalledOnce();
    expect(f.saveReservation).toHaveBeenCalledWith(command, { onHand: 10, reserved: 5 });
  });
  it('does not write for existing reservation', async () => {
    const f = fixture(10, 2, true);
    await expect(reserveInventory(command, f.port)).resolves.toMatchObject({ status: 'already_reserved' });
    expect(f.loadLocked).not.toHaveBeenCalled();
    expect(f.saveReservation).not.toHaveBeenCalled();
  });
  it('does not write when stock is insufficient', async () => {
    const f = fixture(4, 3);
    await expect(reserveInventory(command, f.port)).resolves.toMatchObject({ status: 'insufficient_stock' });
    expect(f.saveReservation).not.toHaveBeenCalled();
  });
  it('rejects invalid request before opening a transaction', async () => {
    const f = fixture(10, 0);
    await expect(reserveInventory({ ...command, units: 0 }, f.port)).rejects.toThrow(RangeError);
    expect(f.transact).not.toHaveBeenCalled();
  });
});
