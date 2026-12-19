import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { Prisma, PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { reserveOrderUnified } from '../../src/modules/inventory/application/unified-reservation';
import { createPrismaUnifiedTransactionRunner } from '../../src/modules/inventory/infrastructure/prisma-unified-transaction-runner';
import { PrismaOrdersReservationAdapter } from '../../src/modules/inventory/infrastructure/prisma-orders-reservation-adapter';
import { testRequest } from '../helpers/test-request';

const session = vi.hoisted(() => ({ id: '', role: 'ADMIN' as const }));
vi.mock('@/auth', () => ({ authOptions: {} }));
vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: session }) }));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: <T>(work: (tx: Prisma.TransactionClient) => Promise<T>, options?: { isolationLevel?: Prisma.TransactionIsolationLevel }) => db!.$transaction(work, options) } }));
import { POST as legacyReserve } from '../../src/app/api/admin/warehouse/orders/[orderId]/reserve/route';

const enabled = process.env.RUN_DB_TESTS === 'true';
function url(): string {
  const value = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(value.hostname) || !/^\/[a-z0-9_]+_test$/i.test(value.pathname)) throw new Error('Dedicated local PostgreSQL _test database required');
  return value.href;
}
const db = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: url(), max: 10 }) }) : undefined;
const suite = enabled ? describe : describe.skip;
suite('legacy Orders and unified reservation parity on disposable PostgreSQL', () => {
  afterAll(async () => { await db?.$disconnect(); });
  it('compares isolated successful reservations and verifies competing unified orders do not oversell', async () => {
    const client = db!, tag = randomUUID();
    const admin = await client.user.create({ data: { role: 'ADMIN', name: 'Test admin', email: `${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    session.id = admin.id;
    const retailer = await client.user.create({ data: { role: 'RETAILER', name: 'Test retailer', email: `r-${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    const store = await client.retailerStore.create({ data: { ownerId: retailer.id, shopName: 'Test', city: 'Test', zone: 'Test' } });
    const supplier = await client.supplier.create({ data: { name: tag } });
    const product = await client.product.create({ data: { sku: tag, name: 'Test product', category: 'Test', unitSize: 'Unit', supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouses = await Promise.all([0, 1, 2].map(async index => {
      const warehouse = await client.warehouse.create({ data: { code: `${tag}-${index}`, name: 'Test', city: 'Test' } });
      const location = await client.warehouseLocation.create({ data: { warehouseId: warehouse.id, code: 'PICK', name: 'Pick', type: 'PICKING' } });
      await client.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: 'AVAILABLE', quantity: 5 } });
      return warehouse;
    }));
    const makeOrder = (quantity: number) => client.order.create({ data: { idempotencyKey: randomUUID(), retailerId: store.id, subtotalAmount: quantity, totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0, finalPayableCod: quantity, items: { create: { productId: product.id, quantity, unitWholesalePrice: 1, appliedDiscountPct: 0, unitNetPrice: 1, cashbackPct: 0, earnedCashbackAmount: 0 } } } });
    const orders = [await makeOrder(4), await makeOrder(4), await makeOrder(4), await makeOrder(4)];
    const ids = orders.map(order => order.id);
    try {
      const response = await legacyReserve(new Request(testRequest(`/api/admin/warehouse/orders/${ids[0]}/reserve`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ warehouseId: warehouses[0].id, idempotencyKey: randomUUID() }) }), { params: Promise.resolve({ orderId: ids[0] }) });
      expect(response.status).toBe(200);
      const runner = createPrismaUnifiedTransactionRunner<Prisma.TransactionClient>(client, tx => new PrismaOrdersReservationAdapter(tx));
      const command = (orderId: string, warehouseId: string) => ({ orderId, warehouseId, actorId: admin.id, idempotencyKey: randomUUID() });
      expect((await reserveOrderUnified(command(ids[1], warehouses[1].id), runner)).status).toBe('reserved');
      const snapshot = async (warehouseId: string) => {
        const balances = await client.stockBalance.findMany({ where: { warehouseId }, select: { bucket: true, quantity: true }, orderBy: { bucket: 'asc' } });
        const allocations = await client.fulfillmentAllocation.findMany({ where: { fulfillment: { warehouseId } }, select: { reservedQuantity: true, pickedQuantity: true } });
        const movements = await client.stockMovement.findMany({ where: { warehouseId, type: 'RESERVATION' }, select: { bucket: true, quantity: true }, orderBy: { bucket: 'asc' } });
        return { balances, allocations, movements };
      };
      expect(await snapshot(warehouses[1].id)).toEqual(await snapshot(warehouses[0].id));
      const concurrent = await Promise.all([reserveOrderUnified(command(ids[2], warehouses[2].id), runner), reserveOrderUnified(command(ids[3], warehouses[2].id), runner)]);
      expect(concurrent.map(result => result.status).sort()).toEqual(['insufficient_stock', 'reserved']);
      const balance = await client.stockBalance.findMany({ where: { warehouseId: warehouses[2].id }, select: { bucket: true, quantity: true } });
      expect(balance.find(row => row.bucket === 'AVAILABLE')?.quantity).toBe(1);
      expect(balance.find(row => row.bucket === 'RESERVED')?.quantity).toBe(4);
    } finally {
      await client.stockMovement.deleteMany({ where: { warehouseId: { in: warehouses.map(item => item.id) } } });
      await client.fulfillmentAllocation.deleteMany({ where: { fulfillment: { orderId: { in: ids } } } });
      await client.orderFulfillment.deleteMany({ where: { orderId: { in: ids } } });
      await client.orderItem.deleteMany({ where: { orderId: { in: ids } } });
      await client.order.deleteMany({ where: { id: { in: ids } } });
      await client.stockBalance.deleteMany({ where: { warehouseId: { in: warehouses.map(item => item.id) } } });
      await client.warehouseLocation.deleteMany({ where: { warehouseId: { in: warehouses.map(item => item.id) } } });
      await client.warehouse.deleteMany({ where: { id: { in: warehouses.map(item => item.id) } } });
      await client.product.delete({ where: { id: product.id } });
      await client.supplier.delete({ where: { id: supplier.id } });
      await client.retailerStore.delete({ where: { id: store.id } });
      await client.user.deleteMany({ where: { id: { in: [admin.id, retailer.id] } } });
      session.id = '';
    }
  }, 60000);
});
