import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient, type Prisma } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { reserveOrderUnified } from '../../src/modules/inventory/application/unified-reservation';
import { createPrismaUnifiedTransactionRunner } from '../../src/modules/inventory/infrastructure/prisma-unified-transaction-runner';
import { PrismaIdempotentOrdersReservationAdapter } from '../../src/modules/inventory/infrastructure/prisma-idempotent-orders-reservation-adapter';

const enabled = process.env.RUN_IDEMPOTENT_RESERVATION_DB_TESTS === 'true';
function testUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error('Dedicated local PostgreSQL _test database required');
  return url.href;
}
const db = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testUrl(), max: 8 }) }) : undefined;
const suite = enabled ? describe : describe.skip;
suite('reserveOrderUnified with persisted Prisma idempotency (real PostgreSQL)', () => {
  afterAll(async () => { await db?.$disconnect(); });
  it('reserves once, replays without writes, rejects changed identity and preserves balances', async () => {
    const client = db!;
    const table = await client.$queryRaw<Array<{ name: string | null }>>`SELECT to_regclass('"ReservationIdempotency"')::text AS name`;
    if (!table[0]?.name) throw new Error('ReservationIdempotency migration must be applied to disposable test DB');
    const tag = randomUUID();
    const actor = await client.user.create({ data: { role: 'ADMIN', name: 'Test actor', email: `${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    const retailer = await client.user.create({ data: { role: 'RETAILER', name: 'Test retailer', email: `r-${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    const store = await client.retailerStore.create({ data: { ownerId: retailer.id, shopName: 'Test', city: 'Test', zone: 'Test' } });
    const supplier = await client.supplier.create({ data: { name: tag } });
    const product = await client.product.create({ data: { sku: tag, name: 'Test', category: 'Test', unitSize: 'Unit', supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouse = await client.warehouse.create({ data: { code: tag, name: 'Test', city: 'Test' } });
    const location = await client.warehouseLocation.create({ data: { warehouseId: warehouse.id, code: 'PICK', name: 'Pick', type: 'PICKING' } });
    await client.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: 'AVAILABLE', quantity: 5 } });
    const order = await client.order.create({ data: { idempotencyKey: randomUUID(), retailerId: store.id, subtotalAmount: 4, totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0, finalPayableCod: 4, items: { create: { productId: product.id, quantity: 4, unitWholesalePrice: 1, appliedDiscountPct: 0, unitNetPrice: 1, cashbackPct: 0, earnedCashbackAmount: 0 } } } });
    const key = randomUUID();
    const command = { orderId: order.id, warehouseId: warehouse.id, actorId: actor.id, idempotencyKey: key };
    try {
      const runner = createPrismaUnifiedTransactionRunner<Prisma.TransactionClient>(client, tx => new PrismaIdempotentOrdersReservationAdapter(tx));
      const first = await reserveOrderUnified(command, runner);
      expect(first.status).toBe('reserved');
      const replay = await reserveOrderUnified(command, runner);
      expect(replay).toEqual({ fulfillmentId: first.fulfillmentId, status: 'already_reserved' });
      await expect(reserveOrderUnified({ ...command, idempotencyKey: randomUUID() }, runner)).rejects.toThrow('idempotency conflict');
      const records = await client.$queryRaw<Array<{ fingerprint: string; fulfillmentId: string }>>`SELECT "fingerprint", "fulfillmentId" FROM "ReservationIdempotency" WHERE "orderId" = ${order.id}`;
      expect(records).toHaveLength(1);
      expect(records[0].fingerprint).toMatch(/^[a-f0-9]{64}$/);
      expect(records[0].fulfillmentId).toBe(first.fulfillmentId);
      expect(await client.orderFulfillment.count({ where: { orderId: order.id } })).toBe(1);
      expect(await client.fulfillmentAllocation.count({ where: { fulfillmentId: first.fulfillmentId } })).toBe(1);
      const balances = await client.stockBalance.findMany({ where: { warehouseId: warehouse.id }, select: { bucket: true, quantity: true } });
      expect(balances.find(row => row.bucket === 'AVAILABLE')?.quantity).toBe(1);
      expect(balances.find(row => row.bucket === 'RESERVED')?.quantity).toBe(4);
      const movements = await client.stockMovement.findMany({ where: { warehouseId: warehouse.id, type: 'RESERVATION' } });
      expect(movements).toHaveLength(2);
      expect(movements.reduce((sum, row) => sum + row.quantity, 0)).toBe(0);
    } finally {
      await client.$executeRaw`DELETE FROM "ReservationIdempotency" WHERE "orderId" = ${order.id}`;
      await client.stockMovement.deleteMany({ where: { warehouseId: warehouse.id } });
      await client.fulfillmentAllocation.deleteMany({ where: { fulfillment: { orderId: order.id } } });
      await client.orderFulfillment.deleteMany({ where: { orderId: order.id } });
      await client.orderItem.deleteMany({ where: { orderId: order.id } });
      await client.order.delete({ where: { id: order.id } });
      await client.stockBalance.deleteMany({ where: { warehouseId: warehouse.id } });
      await client.warehouseLocation.deleteMany({ where: { warehouseId: warehouse.id } });
      await client.warehouse.delete({ where: { id: warehouse.id } });
      await client.product.delete({ where: { id: product.id } });
      await client.supplier.delete({ where: { id: supplier.id } });
      await client.retailerStore.delete({ where: { id: store.id } });
      await client.user.deleteMany({ where: { id: { in: [actor.id, retailer.id] } } });
    }
  }, 60000);
});
