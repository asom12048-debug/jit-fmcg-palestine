import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import { PrismaIdempotentOrdersReservationAdapter } from './prisma-idempotent-orders-reservation-adapter';
import { reservationFingerprint } from '../domain/reservation-idempotency';

const command = { orderId: 'o', warehouseId: 'w', actorId: 'a', idempotencyKey: 'k' };
const identity = { ...command, items: [{ orderItemId: 'i', productId: 'p', quantity: 2 }] };
function makeTx(rows: unknown[] = [], fulfillment: unknown = null) {
  return {
    orderItem: { findMany: vi.fn(async () => [{ id: 'i', productId: 'p', quantity: 2 }]) },
    orderFulfillment: { findUnique: vi.fn(async () => fulfillment) },
    $queryRaw: vi.fn(async () => rows),
    $executeRaw: vi.fn(async () => 1),
  };
}
describe('opt-in durable reservation adapter replay boundary', () => {
  it('rejects an untracked legacy fulfillment', async () => {
    const tx = makeTx([], { id: 'legacy' });
    await expect(new PrismaIdempotentOrdersReservationAdapter(tx as unknown as Prisma.TransactionClient).findExisting(command)).rejects.toThrow('legacy reservation identity requires reconciliation');
  });
  it('accepts a persisted exact replay without writes', async () => {
    const row = { ...command, fingerprint: reservationFingerprint(identity), fulfillmentId: 'f' };
    const tx = makeTx([row], { orderId: 'o', warehouseId: 'w', status: 'RESERVED' });
    await expect(new PrismaIdempotentOrdersReservationAdapter(tx as unknown as Prisma.TransactionClient).findExisting(command)).resolves.toEqual({ fulfillmentId: 'f', status: 'already_reserved' });
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
  it('rejects changed payload or key before writing', async () => {
    const row = { ...command, fingerprint: reservationFingerprint(identity), fulfillmentId: 'f' };
    const tx = makeTx([row], { orderId: 'o', warehouseId: 'w', status: 'RESERVED' });
    tx.orderItem.findMany.mockResolvedValue([{ id: 'i', productId: 'p', quantity: 3 }]);
    await expect(new PrismaIdempotentOrdersReservationAdapter(tx as unknown as Prisma.TransactionClient).findExisting(command)).rejects.toThrow('idempotency conflict');
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    const tx2 = makeTx([row]);
    await expect(new PrismaIdempotentOrdersReservationAdapter(tx2 as unknown as Prisma.TransactionClient).findExisting({ ...command, idempotencyKey: 'other' })).rejects.toThrow('idempotency conflict');
  });
  it('does not claim identity on an initial read without stock', async () => {
    const tx = makeTx();
    await expect(new PrismaIdempotentOrdersReservationAdapter(tx as unknown as Prisma.TransactionClient).findExisting(command)).resolves.toBeNull();
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
