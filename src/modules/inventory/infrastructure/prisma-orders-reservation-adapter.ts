import type { Prisma } from '@/generated/prisma/client';
import { incrementStockBalance } from '@/lib/stock-balance';
import type { PlannedAllocation, ReservationPlan, UnifiedReservationCommand, UnifiedReservationResult, UnifiedReservationTransaction } from '../application/unified-reservation';

/** One Prisma transaction client per attempt. Never call this through a root Prisma client. */
export class PrismaOrdersReservationAdapter implements UnifiedReservationTransaction {
  private source = new Map<string, { id: string; quantity: number; version: number }>();
  private orderId = '';
  private warehouseId = '';
  private expected = new Map<string, number>();
  constructor(private readonly tx: Prisma.TransactionClient) {}
  private key(item: PlannedAllocation) { return JSON.stringify([item.allocation.orderItemId, item.allocation.locationId, item.allocation.lotId]); }

  async findExisting(command: UnifiedReservationCommand): Promise<UnifiedReservationResult | null> {
    const existing = await this.tx.orderFulfillment.findUnique({ where: { orderId: command.orderId }, select: { id: true, warehouseId: true, status: true } });
    if (!existing) return null;
    if (existing.warehouseId !== command.warehouseId || existing.status !== 'RESERVED') throw new Error('reservation state conflict');
    const movement = await this.tx.stockMovement.findFirst({ where: { warehouseId: command.warehouseId, referenceType: 'ORDER', referenceId: command.orderId, idempotencyKey: { startsWith: `${command.idempotencyKey}:out:` } } });
    if (!movement) throw new Error('idempotency conflict');
    return { fulfillmentId: existing.id, status: 'already_reserved' };
  }

  async plan(command: UnifiedReservationCommand): Promise<ReservationPlan | null> {
    const order = await this.tx.order.findUnique({ where: { id: command.orderId }, select: { status: true, items: { select: { id: true, productId: true, quantity: true } } } });
    if (!order || order.status !== 'PENDING_PROCUREMENT') throw new Error('invalid order state');
    const warehouse = await this.tx.warehouse.findFirst({ where: { id: command.warehouseId, status: 'ACTIVE' }, select: { id: true } });
    if (!warehouse) throw new Error('invalid warehouse');
    this.orderId = command.orderId;
    this.warehouseId = command.warehouseId;
    const allocations: PlannedAllocation[] = [];
    for (const item of order.items) {
      let remaining = item.quantity;
      const balances = await this.tx.stockBalance.findMany({
        where: { warehouseId: command.warehouseId, productId: item.productId, bucket: 'AVAILABLE', quantity: { gt: 0 }, location: { isActive: true }, OR: [{ lotId: null }, { lot: { isBlocked: false, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } }] },
        select: { id: true, locationId: true, lotId: true, quantity: true, version: true, location: { select: { warehouseId: true } }, lot: { select: { warehouseId: true, productId: true, isBlocked: true, expiresAt: true } } },
        orderBy: [{ lot: { expiresAt: 'asc' } }, { updatedAt: 'asc' }],
      });
      for (const balance of balances) {
        if (remaining === 0) break;
        const units = Math.min(remaining, balance.quantity);
        const allocation = { fulfillmentId: command.orderId, orderItemId: item.id, productId: item.productId, locationId: balance.locationId, lotId: balance.lotId, reservedQuantity: units, pickedQuantity: 0 };
        allocations.push({ allocation, ownership: { fulfillmentId: command.orderId, warehouseId: command.warehouseId, orderItemId: item.id, productId: item.productId, locationId: balance.locationId, locationWarehouseId: balance.location.warehouseId, lotId: balance.lotId, lotWarehouseId: balance.lot?.warehouseId ?? null, lotProductId: balance.lot?.productId ?? null, lotBlocked: balance.lot?.isBlocked ?? false, lotExpiresAt: balance.lot?.expiresAt ?? null } });
        const key = JSON.stringify([item.id, balance.locationId, balance.lotId]);
        if (this.source.has(key)) throw new Error('duplicate stock identity');
        this.source.set(key, { id: balance.id, quantity: balance.quantity, version: balance.version });
        remaining -= units;
      }
      if (remaining !== 0) return null;
      this.expected.set(item.id, item.quantity);
    }
    return { lines: order.items.map(item => ({ orderItemId: item.id, productId: item.productId, orderedQuantity: item.quantity })), allocations };
  }

  async lockAndValidate(plan: ReservationPlan, command: UnifiedReservationCommand): Promise<boolean> {
    if (command.orderId !== this.orderId || command.warehouseId !== this.warehouseId) throw new Error('plan identity conflict');
    for (const item of [...plan.allocations].sort((a, b) => this.source.get(this.key(a))!.id.localeCompare(this.source.get(this.key(b))!.id))) {
      const source = this.source.get(this.key(item));
      if (!source) throw new Error('unplanned stock');
      const current = await this.tx.stockBalance.findUnique({ where: { id: source.id }, select: { quantity: true, version: true } });
      if (!current || current.quantity < item.allocation.reservedQuantity || current.version !== source.version) return false;
    }
    return true;
  }

  async createFulfillment(command: UnifiedReservationCommand): Promise<string> {
    const result = await this.tx.orderFulfillment.create({ data: { orderId: command.orderId, warehouseId: command.warehouseId, status: 'PENDING', reservedById: command.actorId }, select: { id: true } });
    return result.id;
  }

  async applyAllocation(fulfillmentId: string, item: PlannedAllocation, command: UnifiedReservationCommand, index: number): Promise<void> {
    const allocation = item.allocation;
    const source = this.source.get(this.key(item));
    if (!source) throw new Error('unplanned allocation');
    const changed = await this.tx.stockBalance.updateMany({ where: { id: source.id, warehouseId: command.warehouseId, version: source.version, quantity: { gte: allocation.reservedQuantity } }, data: { quantity: { decrement: allocation.reservedQuantity }, version: { increment: 1 } } });
    if (changed.count !== 1) throw new Error('insufficient stock after lock');
    const destination = await incrementStockBalance(this.tx, { warehouseId: command.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: 'RESERVED', quantity: allocation.reservedQuantity });
    await this.tx.fulfillmentAllocation.create({ data: { fulfillmentId, orderItemId: allocation.orderItemId, productId: allocation.productId, locationId: allocation.locationId, lotId: allocation.lotId, reservedQuantity: allocation.reservedQuantity } });
    await this.tx.stockMovement.createMany({ data: [
      { warehouseId: command.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: 'RESERVATION', bucket: 'AVAILABLE', quantity: -allocation.reservedQuantity, balanceBefore: source.quantity, balanceAfter: source.quantity - allocation.reservedQuantity, referenceType: 'ORDER', referenceId: command.orderId, idempotencyKey: `${command.idempotencyKey}:out:${index}`, actorId: command.actorId },
      { warehouseId: command.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: 'RESERVATION', bucket: 'RESERVED', quantity: allocation.reservedQuantity, balanceBefore: destination.previousQuantity, balanceAfter: destination.previousQuantity + allocation.reservedQuantity, referenceType: 'ORDER', referenceId: command.orderId, idempotencyKey: `${command.idempotencyKey}:in:${index}`, actorId: command.actorId },
    ] });
  }

  async finalize(fulfillmentId: string, plan: ReservationPlan): Promise<void> {
    const rows = await this.tx.fulfillmentAllocation.findMany({ where: { fulfillmentId }, select: { orderItemId: true, reservedQuantity: true, pickedQuantity: true } });
    for (const [itemId, units] of this.expected) {
      if (rows.filter(row => row.orderItemId === itemId).reduce((sum, row) => sum + row.reservedQuantity, 0) !== units) throw new Error('allocation reconciliation failed');
    }
    if (rows.length !== plan.allocations.length || rows.some(row => row.pickedQuantity !== 0)) throw new Error('allocation count mismatch');
    const movements = await this.tx.stockMovement.findMany({ where: { referenceType: 'ORDER', referenceId: this.orderId, type: 'RESERVATION' }, select: { quantity: true } });
    if (movements.length !== plan.allocations.length * 2 || movements.reduce((sum, row) => sum + row.quantity, 0) !== 0) throw new Error('movement reconciliation failed');
    await this.tx.orderFulfillment.update({ where: { id: fulfillmentId }, data: { status: 'RESERVED', reservedAt: new Date() } });
  }
}
