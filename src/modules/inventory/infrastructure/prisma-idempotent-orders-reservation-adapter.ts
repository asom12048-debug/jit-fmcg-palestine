import type { Prisma } from '@/generated/prisma/client';
import { reservationFingerprint, assertReservationReplay, type ReservationIdentity } from '../domain/reservation-idempotency';
import type { ReservationPlan, UnifiedReservationCommand, UnifiedReservationResult } from '../application/unified-reservation';
import { claimReservationIdentity, completeReservationIdentity, type IdentityRow } from './reservation-idempotency-store';
import { PrismaOrdersReservationAdapter } from './prisma-orders-reservation-adapter';

/** Opt-in only. Requires approved ReservationIdempotency migration before use.
 * Use with createPrismaUnifiedTransactionRunner; all operations share one tx.
 * The legacy production Orders route is intentionally untouched.
 */
export class PrismaIdempotentOrdersReservationAdapter extends PrismaOrdersReservationAdapter {
  private identity: ReservationIdentity | null = null;
  constructor(private readonly scopedTx: Prisma.TransactionClient) { super(scopedTx); }

  private async snapshot(command: UnifiedReservationCommand): Promise<ReservationIdentity> {
    const items = await this.scopedTx.orderItem.findMany({ where: { orderId: command.orderId }, select: { id: true, productId: true, quantity: true } });
    return { ...command, items: items.map(item => ({ orderItemId: item.id, productId: item.productId, quantity: item.quantity })) };
  }

  override async findExisting(command: UnifiedReservationCommand): Promise<UnifiedReservationResult | null> {
    const identity = await this.snapshot(command);
    const fingerprint = reservationFingerprint(identity);
    const rows = await this.scopedTx.$queryRaw<IdentityRow[]>`SELECT "idempotencyKey", "orderId", "warehouseId", "actorId", "fingerprint", "fulfillmentId" FROM "ReservationIdempotency" WHERE "idempotencyKey" = ${command.idempotencyKey} OR "orderId" = ${command.orderId} FOR UPDATE`;
    if (rows.length > 1) throw new Error('idempotency conflict');
    const existing = rows[0];
    if (!existing) {
      // Legacy reservations without a persisted fingerprint cannot be accepted as replay.
      const legacy = await this.scopedTx.orderFulfillment.findUnique({ where: { orderId: command.orderId }, select: { id: true } });
      if (legacy) throw new Error('legacy reservation identity requires reconciliation');
      this.identity = identity;
      return null;
    }
    if (existing.idempotencyKey !== command.idempotencyKey || existing.orderId !== command.orderId || existing.warehouseId !== command.warehouseId || existing.actorId !== command.actorId) throw new Error('idempotency conflict');
    assertReservationReplay(existing.fingerprint, fingerprint);
    if (!existing.fulfillmentId) throw new Error('reservation identity incomplete');
    const fulfillment = await this.scopedTx.orderFulfillment.findUnique({ where: { id: existing.fulfillmentId }, select: { orderId: true, warehouseId: true, status: true } });
    if (!fulfillment || fulfillment.orderId !== command.orderId || fulfillment.warehouseId !== command.warehouseId || fulfillment.status !== 'RESERVED') throw new Error('reservation state conflict');
    return { fulfillmentId: existing.fulfillmentId, status: 'already_reserved' };
  }

  override async createFulfillment(command: UnifiedReservationCommand): Promise<string> {
    if (!this.identity || this.identity.orderId !== command.orderId || this.identity.idempotencyKey !== command.idempotencyKey) throw new Error('reservation identity not initialized');
    const claim = await claimReservationIdentity(this.scopedTx, this.identity);
    if (claim.kind !== 'new') throw new Error('idempotency conflict: concurrent replay must retry');
    return super.createFulfillment(command);
  }

  override async finalize(fulfillmentId: string, plan: ReservationPlan): Promise<void> {
    if (!this.identity) throw new Error('reservation identity not initialized');
    await super.finalize(fulfillmentId, plan);
    await completeReservationIdentity(this.scopedTx, this.identity, fulfillmentId);
  }
}
