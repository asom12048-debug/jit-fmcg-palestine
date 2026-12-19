import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient, Prisma } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const session = vi.hoisted(() => ({ id: '', role: 'ADMIN' as const }));
vi.mock('@/auth', () => ({ authOptions: {} }));
vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: session }) }));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: <T>(work: (tx: Prisma.TransactionClient) => Promise<T>, options?: { isolationLevel?: Prisma.TransactionIsolationLevel }) => db!.$transaction(work, options) } }));
import { POST as reserve } from '../../src/app/api/admin/warehouse/orders/[orderId]/reserve/route';
import { POST as pick } from '../../src/app/api/admin/warehouse/orders/[orderId]/pick/route';
import { POST as load } from '../../src/app/api/admin/warehouse/orders/[orderId]/load/route';

const enabled = process.env.RUN_IDEMPOTENT_RESERVATION_DB_TESTS === 'true';
function dedicatedUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error('Dedicated local PostgreSQL _test database required');
  return url.href;
}
const db = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: dedicatedUrl(), max: 10 }) }) : undefined;
const suite = enabled ? describe : describe.skip;
suite('Unified RESERVE -> PICK -> LOAD API journey on disposable PostgreSQL', () => {
  afterAll(async () => { await db?.$disconnect(); });
  it('conserves stock and rejects mismatched PICK/LOAD replay keys', async () => {
    const client = db!;
    const oldFlag = process.env.ORDERS_UNIFIED_RESERVATION_ENABLED;
    process.env.ORDERS_UNIFIED_RESERVATION_ENABLED = 'true';
    const tag = randomUUID();
    const admin = await client.user.create({ data: { role: 'ADMIN', name: 'Admin', email: `${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    session.id = admin.id;
    const driver = await client.user.create({ data: { role: 'DRIVER', name: 'Driver', email: `d-${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    const retailer = await client.user.create({ data: { role: 'RETAILER', name: 'Retailer', email: `r-${tag}@test.invalid`, passwordHash: 'fixture-only' } });
    const store = await client.retailerStore.create({ data: { ownerId: retailer.id, shopName: 'Test', city: 'Test', zone: 'Test' } });
    const supplier = await client.supplier.create({ data: { name: tag } });
    const product = await client.product.create({ data: { sku: tag, name: 'Test', category: 'Test', unitSize: 'Unit', supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouse = await client.warehouse.create({ data: { code: tag, name: 'Test', city: 'Test' } });
    const location = await client.warehouseLocation.create({ data: { warehouseId: warehouse.id, code: 'PICK', name: 'Pick', type: 'PICKING' } });
    await client.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: 'AVAILABLE', quantity: 5 } });
    const order = await client.order.create({ data: { idempotencyKey: randomUUID(), retailerId: store.id, subtotalAmount: 4, totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0, finalPayableCod: 4, items: { create: { productId: product.id, quantity: 4, unitWholesalePrice: 1, appliedDiscountPct: 0, unitNetPrice: 1, cashbackPct: 0, earnedCashbackAmount: 0 } } } });
    const keys = { reserve: randomUUID(), pick: randomUUID(), load: randomUUID() };
    const call = (handler: typeof reserve, body: object) => handler(new Request('http://<scrubbed-url-domain>/api/admin/warehouse/orders/' + order.id + '/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ orderId: order.id }) });
    try {
      const reserved = await call(reserve, { warehouseId: warehouse.id, idempotencyKey: keys.reserve });
      expect(reserved.status).toBe(200);
      const picked = await call(pick, { warehouseId: warehouse.id, idempotencyKey: keys.pick });
      expect(picked.status).toBe(200);
      expect((await call(pick, { warehouseId: warehouse.id, idempotencyKey: keys.pick })).status).toBe(200);
      expect((await call(pick, { warehouseId: warehouse.id, idempotencyKey: randomUUID() })).status).toBe(409);
      const loaded = await call(load, { warehouseId: warehouse.id, driverId: driver.id, idempotencyKey: keys.load });
      expect(loaded.status).toBe(200);
      expect((await call(load, { warehouseId: warehouse.id, driverId: driver.id, idempotencyKey: keys.load })).status).toBe(200);
      expect((await call(load, { warehouseId: warehouse.id, driverId: driver.id, idempotencyKey: randomUUID() })).status).toBe(409);
      const fulfillment = await client.orderFulfillment.findUniqueOrThrow({ where: { orderId: order.id } });
      expect(fulfillment.status).toBe('LOADED');
      const balances = await client.stockBalance.findMany({ where: { warehouseId: warehouse.id }, select: { bucket: true, quantity: true } });
      expect(balances.find(row => row.bucket === 'AVAILABLE')?.quantity).toBe(1);
      expect(balances.find(row => row.bucket === 'RESERVED')?.quantity).toBe(0);
      expect(balances.find(row => row.bucket === 'PICKED')?.quantity).toBe(0);
      expect(balances.find(row => row.bucket === 'LOADED')?.quantity).toBe(4);
      for (const type of ['RESERVATION', 'PICK', 'LOAD'] as const) {
        const movements = await client.stockMovement.findMany({ where: { warehouseId: warehouse.id, type } });
        expect(movements).toHaveLength(2);
        expect(movements.reduce((sum, row) => sum + row.quantity, 0)).toBe(0);
      }
    } finally {
      await client.$executeRaw`DELETE FROM "ReservationIdempotency" WHERE "orderId" = ${order.id}`;
      await client.stockMovement.deleteMany({ where: { warehouseId: warehouse.id } });
      await client.deliveryItem.deleteMany({ where: { stop: { orderId: order.id } } });
      await client.deliveryStop.deleteMany({ where: { orderId: order.id } });
      await client.deliveryRun.deleteMany({ where: { warehouseId: warehouse.id } });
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
      await client.user.deleteMany({ where: { id: { in: [admin.id, driver.id, retailer.id] } } });
      session.id = '';
      if (oldFlag === undefined) delete process.env.ORDERS_UNIFIED_RESERVATION_ENABLED; else process.env.ORDERS_UNIFIED_RESERVATION_ENABLED = oldFlag;
    }
  }, 60000);
});
