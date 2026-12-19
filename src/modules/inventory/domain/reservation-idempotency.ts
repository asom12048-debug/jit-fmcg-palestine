import { createHash } from 'node:crypto';

export type ReservationIdentity = Readonly<{
  orderId: string;
  warehouseId: string;
  actorId: string;
  idempotencyKey: string;
  items: readonly Readonly<{ orderItemId: string; productId: string; quantity: number }>[];
}>;

/** Deterministic across item order; binds request key and immutable order snapshot. */
export function reservationFingerprint(identity: ReservationIdentity): string {
  for (const value of [identity.orderId, identity.warehouseId, identity.actorId, identity.idempotencyKey]) {
    if (!value.trim()) throw new Error('invalid reservation identity');
  }
  const seen = new Set<string>();
  const items = identity.items.map(item => {
    if (!item.orderItemId.trim() || !item.productId.trim() || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) throw new Error('invalid reservation line');
    if (seen.has(item.orderItemId)) throw new Error('duplicate reservation line');
    seen.add(item.orderItemId);
    return [item.orderItemId, item.productId, item.quantity] as const;
  }).sort((a, b) => a[0].localeCompare(b[0]));
  if (!items.length) throw new Error('empty reservation');
  return createHash('sha256').update(JSON.stringify(['reservation-v1', identity.orderId, identity.warehouseId, identity.actorId, identity.idempotencyKey, items])).digest('hex');
}

export function assertReservationReplay(expected: string, actual: string): void {
  if (!/^[a-f0-9]{64}$/.test(expected) || expected !== actual) throw new Error('idempotency conflict');
}
