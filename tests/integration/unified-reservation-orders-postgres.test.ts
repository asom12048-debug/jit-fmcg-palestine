import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient, type Prisma } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { reserveOrderUnified } from '../../src/modules/inventory/application/unified-reservation';
import { createPrismaUnifiedTransactionRunner } from '../../src/modules/inventory/infrastructure/prisma-unified-transaction-runner';
import { PrismaOrdersReservationAdapter } from '../../src/modules/inventory/infrastructure/prisma-orders-reservation-adapter';

const enabled = process.env.RUN_DB_TESTS === 'true';
function dedicatedUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error('Dedicated local PostgreSQL _test database required');
  return url.href;
}
const db = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: dedicatedUrl(), max: 8 }) }) : undefined;
const suite = enabled ? describe : describe.skip;
suite('unified adapter vs Orders warehouse schema (disposable PostgreSQL)', () => {
  afterAll(async () => { await db?.$disconnect(); });
  it('atomically reserves, audits, replays and rejects oversell', async () => {
    const client = db!;
    const tag = randomUUID();
    const actor = await client.user.create({ data: { role: 'ADMIN', name: 'Test actor', email: `${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    const retailer = await client.user.create({ data: { role: 'RETAILER', name: 'Test retailer', email: `r-${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    const store = await client.retailerStore.create({ data: { ownerId: retailer.id, shopName: 'Test', city: 'Test', zone: 'Test' } });
    const supplier = await client.supplier.create({ data: { name: tag } });
    const product = await client.product.create({ data: { sku: tag, name: 'Test product', category: 'Test', unitSize: 'Unit', supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouse = await client.warehouse.create({ data: { code: tag, name: 'Test warehouse', city: 'Test' } });
    const location = await client.warehouseLocation.create({ data: { warehouseId: warehouse.id, code: 'PICK', name: 'Pick', type: 'PICKING' } });
    await client.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: 'AVAILABLE', quantity: 5 } });
    const createOrder = (quantity: number) => client.order.create({ data: { idempotencyKey: randomUUID(), retailerId: store.id, subtotalAmount: quantity, totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0, finalPayableCod: quantity, items: { create: { productId: product.id, quantity, unitWholesalePrice: 1, appliedDiscountPct: 0, unitNetPrice: 1, cashbackPct: 0, earnedCashbackAmount: 0 } } } });
    const orders = [await createOrder(4), await createOrder(4)];
    const ids = orders.map(order => order.id);
    try {
      const runner = createPrismaUnifiedTransactionRunner<Prisma.TransactionClient>(client, tx => new PrismaOrdersReservationAdapter(tx));
      const command = (orderId: string, idempotencyKey: string) => ({ orderId, warehouseId: warehouse.id, actorId: actor.id, idempotencyKey });
      const key = randomUUID();
      expect((await reserveOrderUnified(command(ids[0], key), runner)).status).toBe('reserved');
      expect((await reserveOrderUnified(command(ids[0], key), runner)).status).toBe('already_reserved');
      await expect(reserveOrderUnified(command(ids[0], randomUUID()), runner)).rejects.toThrow('idempotency conflict');
      expect((await reserveOrderUnified(command(ids[1], randomUUID()), runner)).status).toBe('insufficient_stock');
      expect(await client.orderFulfillment.count({ where: { orderId: { in: ids } } })).toBe(1);
      expect(await client.fulfillmentAllocation.count({ where: { fulfillment: { orderId: { in: ids } } } })).toBe(1);
      const balances = await client.stockBalance.findMany({ where: { warehouseId: warehouse.id }, select: { bucket: true, quantity: true } });
      expect(balances.find(row => row.bucket === 'AVAILABLE')?.quantity).toBe(1);
      expect(balances.find(row => row.bucket === 'RESERVED')?.quantity).toBe(4);
      const movements = await client.stockMovement.findMany({ where: { warehouseId: warehouse.id, type: 'RESERVATION' } });
      expect(movements).toHaveLength(2);
      expect(movements.reduce((sum, row) => sum + row.quantity, 0)).toBe(0);
    } finally {
      await client.stockMovement.deleteMany({ where: { warehouseId: warehouse.id } });
      await client.fulfillmentAllocation.deleteMany({ where: { fulfillment: { orderId: { in: ids } } } });
      await client.orderFulfillment.deleteMany({ where: { orderId: { in: ids } } });
      await client.orderItem.deleteMany({ where: { orderId: { in: ids } } });
      await client.order.deleteMany({ where: { id: { in: ids } } });
      await client.stockBalance.deleteMany({ where: { warehouseId: warehouse.id } });
      await client.warehouseLocation.deleteMany({ where: { warehouseId: warehouse.id } });
      await client.warehouse.delete({ where: { id: warehouse.id } });
      await client.product.delete({ where: { id: product.id } });
      await client.supplier.delete({ where: { id: supplier.id } });
      await client.retailerStore.delete({ where: { id: store.id } });
      await client.user.deleteMany({ where: { id: { in: [actor.id, retailer.id] } } });
    }
  }, 30000);
});
