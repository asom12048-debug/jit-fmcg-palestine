import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { isPrismaCode } from '@/lib/prisma-errors';
import { apiErrorResponse, apiSuccess } from '@/lib/api-response';
import { reserveOrderUnified } from '../application/unified-reservation';
import { createPrismaUnifiedTransactionRunner } from './prisma-unified-transaction-runner';
import { PrismaIdempotentOrdersReservationAdapter } from './prisma-idempotent-orders-reservation-adapter';

/** One-writer cutover. Disabled unless explicitly enabled after migration and review. */
export function unifiedOrdersCutoverEnabled(): boolean {
  return process.env.ORDERS_UNIFIED_RESERVATION_ENABLED === 'true';
}

export async function reserveViaUnifiedOrdersRoute(request: Request, command: { orderId: string; warehouseId: string; actorId: string; idempotencyKey: string }): Promise<Response> {
  // Never silently fall back to the legacy writer when the unified path fails.
  try {
    const runner = createPrismaUnifiedTransactionRunner<Prisma.TransactionClient>(prisma, tx => new PrismaIdempotentOrdersReservationAdapter(tx));
    const result = await reserveOrderUnified(command, runner);
    if (result.status === 'insufficient_stock') return apiErrorResponse(409, 'INSUFFICIENT_STOCK', { request });
    return apiSuccess({ id: result.fulfillmentId, status: 'RESERVED', replayed: result.status === 'already_reserved' }, { request });
  } catch (error) {
    if (isPrismaCode(error, 'P2034')) return apiErrorResponse(409, 'RESERVATION_CONFLICT_RETRY', { request });
    if (error instanceof Error && /idempotency conflict|reservation state conflict|legacy reservation identity|reservation identity incomplete|idempotency completion conflict/.test(error.message)) return apiErrorResponse(409, 'RESERVATION_IDEMPOTENCY_CONFLICT', { request });
    if (error instanceof Error && /ReservationIdempotency|does not exist/.test(error.message)) return apiErrorResponse(503, 'RESERVATION_MIGRATION_REQUIRED', { request });
    throw error;
  }
}
