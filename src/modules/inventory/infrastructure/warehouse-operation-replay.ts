export type WarehouseOperation = 'PICK' | 'LOAD';
/** Prisma returns the full StockMovementType enum even when filtered to PICK/LOAD. */
export type MovementIdentity = { type: string; bucket: string; referenceType: string; referenceId: string; actorId: string; idempotencyKey: string };
export interface ReplayMovementReader {
  stockMovement: { findMany(args: { where: { type: WarehouseOperation; idempotencyKey: { in: string[] } }; select: { type: true; bucket: true; referenceType: true; referenceId: true; actorId: true; idempotencyKey: true } }): PromiseLike<MovementIdentity[]> };
}

/** A completed state alone is not proof that the caller owns the operation's replay key. */
export async function assertWarehouseOperationReplay(
  tx: ReplayMovementReader,
  input: { operation: WarehouseOperation; orderId: string; actorId: string; idempotencyKey: string; allocationCount: number; runId?: string },
): Promise<void> {
  if (!Number.isSafeInteger(input.allocationCount) || input.allocationCount <= 0 || !input.idempotencyKey.trim()) throw new Error('WAREHOUSE_OPERATION_REPLAY_CONFLICT');
  const keys = Array.from({ length: input.allocationCount }, (_, i) => [`${input.idempotencyKey}:out:${i}`, `${input.idempotencyKey}:in:${i}`]).flat();
  const rows = await tx.stockMovement.findMany({ where: { type: input.operation, idempotencyKey: { in: keys } }, select: { type: true, bucket: true, referenceType: true, referenceId: true, actorId: true, idempotencyKey: true } });
  const expectedReferenceType = input.operation === 'PICK' ? 'ORDER' : 'DELIVERY_RUN';
  const expectedReferenceId = input.operation === 'PICK' ? input.orderId : input.runId;
  const expectedOutBucket = input.operation === 'PICK' ? 'RESERVED' : 'PICKED';
  const expectedInBucket = input.operation === 'PICK' ? 'PICKED' : 'LOADED';
  if (!expectedReferenceId || rows.length !== keys.length) throw new Error('WAREHOUSE_OPERATION_REPLAY_CONFLICT');
  const byKey = new Map(rows.map(row => [row.idempotencyKey, row]));
  if (byKey.size !== keys.length) throw new Error('WAREHOUSE_OPERATION_REPLAY_CONFLICT');
  for (let i = 0; i < input.allocationCount; i++) {
    for (const [direction, bucket] of [['out', expectedOutBucket], ['in', expectedInBucket]] as const) {
      const row = byKey.get(`${input.idempotencyKey}:${direction}:${i}`);
      if (!row || row.type !== input.operation || row.bucket !== bucket || row.referenceType !== expectedReferenceType || row.referenceId !== expectedReferenceId || row.actorId !== input.actorId) throw new Error('WAREHOUSE_OPERATION_REPLAY_CONFLICT');
    }
  }
}
