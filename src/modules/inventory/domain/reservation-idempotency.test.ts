import { describe, expect, it } from 'vitest';
import { assertReservationReplay, reservationFingerprint } from './reservation-idempotency';

const original = { orderId: 'o', warehouseId: 'w', actorId: 'a', idempotencyKey: 'k', items: [
  { orderItemId: 'b', productId: 'p2', quantity: 2 },
  { orderItemId: 'a', productId: 'p1', quantity: 1 },
] };
describe('canonical reservation idempotency', () => {
  it('is stable under line reordering and accepts exact replay', () => {
    const first = reservationFingerprint(original);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(reservationFingerprint({ ...original, items: [...original.items].reverse() })).toBe(first);
    expect(() => assertReservationReplay(first, first)).not.toThrow();
  });
  it.each([
    { actorId: 'another' }, { warehouseId: 'another' }, { orderId: 'another' }, { idempotencyKey: 'another' },
    { items: [{ orderItemId: 'b', productId: 'p2', quantity: 3 }, original.items[1]] },
    { items: [{ orderItemId: 'b', productId: 'another', quantity: 2 }, original.items[1]] },
  ])('rejects a changed request identity: %j', change => {
    expect(() => assertReservationReplay(reservationFingerprint(original), reservationFingerprint({ ...original, ...change }))).toThrow('idempotency conflict');
  });
  it('rejects duplicated or invalid order items', () => {
    expect(() => reservationFingerprint({ ...original, items: [original.items[0], original.items[0]] })).toThrow('duplicate reservation line');
    expect(() => reservationFingerprint({ ...original, items: [{ orderItemId: 'x', productId: 'p', quantity: 0 }] })).toThrow('invalid reservation line');
  });
});
