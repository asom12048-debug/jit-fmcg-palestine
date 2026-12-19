import { describe, expect, it, vi } from 'vitest';
import { claimReservationIdentity, completeReservationIdentity, type ReservationIdentityTx } from './reservation-idempotency-store';
import { reservationFingerprint } from '../domain/reservation-idempotency';

const identity = { orderId: 'o', warehouseId: 'w', actorId: 'a', idempotencyKey: 'k', items: [{ orderItemId: 'i', productId: 'p', quantity: 2 }] };
function tx(inserted: number, rows: unknown[] = []): ReservationIdentityTx {
  const execute = vi.fn(async () => inserted);
  // Vitest vi.fn erases generic call signatures. Preserve the contract directly.
  const query: ReservationIdentityTx['$queryRaw'] = async <T = unknown>(_query: TemplateStringsArray, ..._values: unknown[]): Promise<T> => rows as T;
  return { $executeRaw: execute, $queryRaw: query };
}
describe('durable reservation identity claim', () => {
  it('claims a new identity inside the supplied transaction', async () => {
    expect(await claimReservationIdentity(tx(1), identity)).toEqual({ kind: 'new' });
  });
  it('accepts exact completed replay without another claim', async () => {
    const row = { ...identity, fingerprint: reservationFingerprint(identity), fulfillmentId: 'f' };
    expect(await claimReservationIdentity(tx(0, [row]), identity)).toEqual({ kind: 'replay', fulfillmentId: 'f' });
  });
  it('rejects same key with different quantity or actor', async () => {
    const row = { ...identity, fingerprint: reservationFingerprint(identity), fulfillmentId: 'f' };
    await expect(claimReservationIdentity(tx(0, [row]), { ...identity, items: [{ orderItemId: 'i', productId: 'p', quantity: 3 }] })).rejects.toThrow('idempotency conflict');
    await expect(claimReservationIdentity(tx(0, [row]), { ...identity, actorId: 'other' })).rejects.toThrow('idempotency conflict');
  });
  it('rejects cross-order key reuse and incomplete identity', async () => {
    await expect(claimReservationIdentity(tx(0, [{ ...identity, fingerprint: reservationFingerprint(identity), fulfillmentId: 'f' }]), { ...identity, orderId: 'other' })).rejects.toThrow('idempotency conflict');
    await expect(claimReservationIdentity(tx(0, [{ ...identity, fingerprint: reservationFingerprint(identity), fulfillmentId: null }]), identity)).rejects.toThrow('reservation identity incomplete');
  });
  it('requires exactly one completion update', async () => {
    await expect(completeReservationIdentity(tx(1), identity, 'f')).resolves.toBeUndefined();
    await expect(completeReservationIdentity(tx(0), identity, 'f')).rejects.toThrow('idempotency completion conflict');
  });
});
