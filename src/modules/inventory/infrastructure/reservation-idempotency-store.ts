import { assertReservationReplay, reservationFingerprint, type ReservationIdentity } from '../domain/reservation-idempotency';

export type IdentityRow = { idempotencyKey: string; orderId: string; warehouseId: string; actorId: string; fingerprint: string; fulfillmentId: string | null };
export interface ReservationIdentityTx {
  $queryRaw<T = unknown>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
  $executeRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<number>;
}

/** Call inside the SAME Serializable transaction as fulfillment and stock writes.
 * Requires the reviewed ReservationIdempotency table migration.
 * A unique key and unique order identity prevent cross-order key reuse.
 */
export async function claimReservationIdentity(tx: ReservationIdentityTx, identity: ReservationIdentity): Promise<{ kind: 'new' } | { kind: 'replay'; fulfillmentId: string }> {
  const fingerprint = reservationFingerprint(identity);
  const inserted = await tx.$executeRaw`INSERT INTO "ReservationIdempotency" ("idempotencyKey", "orderId", "warehouseId", "actorId", "fingerprint") VALUES (${identity.idempotencyKey}, ${identity.orderId}, ${identity.warehouseId}, ${identity.actorId}, ${fingerprint}) ON CONFLICT DO NOTHING`;
  if (inserted === 1) return { kind: 'new' };
  const rows = await tx.$queryRaw<IdentityRow[]>`SELECT "idempotencyKey", "orderId", "warehouseId", "actorId", "fingerprint", "fulfillmentId" FROM "ReservationIdempotency" WHERE "idempotencyKey" = ${identity.idempotencyKey} OR "orderId" = ${identity.orderId} FOR UPDATE`;
  if (rows.length !== 1 || rows[0].idempotencyKey !== identity.idempotencyKey || rows[0].orderId !== identity.orderId || rows[0].warehouseId !== identity.warehouseId || rows[0].actorId !== identity.actorId) throw new Error('idempotency conflict');
  assertReservationReplay(rows[0].fingerprint, fingerprint);
  if (!rows[0].fulfillmentId) throw new Error('reservation identity incomplete');
  return { kind: 'replay', fulfillmentId: rows[0].fulfillmentId };
}

export async function completeReservationIdentity(tx: ReservationIdentityTx, identity: ReservationIdentity, fulfillmentId: string): Promise<void> {
  if (!fulfillmentId.trim()) throw new Error('invalid fulfillment ID');
  const fingerprint = reservationFingerprint(identity);
  const updated = await tx.$executeRaw`UPDATE "ReservationIdempotency" SET "fulfillmentId" = ${fulfillmentId} WHERE "idempotencyKey" = ${identity.idempotencyKey} AND "orderId" = ${identity.orderId} AND "fingerprint" = ${fingerprint} AND "fulfillmentId" IS NULL`;
  if (updated !== 1) throw new Error('idempotency completion conflict');
}
