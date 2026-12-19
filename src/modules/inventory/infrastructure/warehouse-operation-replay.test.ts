import { describe, expect, it } from 'vitest';
import { assertWarehouseOperationReplay, type MovementIdentity, type ReplayMovementReader } from './warehouse-operation-replay';

function reader(rows: MovementIdentity[]): ReplayMovementReader {
  return { stockMovement: { findMany: async ({ where }) => rows.filter(row => row.type === where.type && where.idempotencyKey.in.includes(row.idempotencyKey)) } };
}
function movements(operation: 'PICK' | 'LOAD', key = 'k', actorId = 'actor'): MovementIdentity[] {
  return ['out', 'in'].map(direction => ({ type: operation, bucket: operation === 'PICK' ? (direction === 'out' ? 'RESERVED' : 'PICKED') : (direction === 'out' ? 'PICKED' : 'LOADED'), referenceType: operation === 'PICK' ? 'ORDER' : 'DELIVERY_RUN', referenceId: operation === 'PICK' ? 'order' : 'run', actorId, idempotencyKey: `${key}:${direction}:0` }));
}
describe('warehouse operation replay identity', () => {
  it.each(['PICK', 'LOAD'] as const)('accepts exact %s replay', async operation => {
    await expect(assertWarehouseOperationReplay(reader(movements(operation)), { operation, orderId: 'order', runId: 'run', actorId: 'actor', idempotencyKey: 'k', allocationCount: 1 })).resolves.toBeUndefined();
  });
  it.each(['PICK', 'LOAD'] as const)('rejects wrong key, actor, and incomplete %s movements', async operation => {
    const input = { operation, orderId: 'order', runId: 'run', actorId: 'actor', idempotencyKey: 'k', allocationCount: 1 };
    await expect(assertWarehouseOperationReplay(reader(movements(operation)), { ...input, idempotencyKey: 'other' })).rejects.toThrow('WAREHOUSE_OPERATION_REPLAY_CONFLICT');
    await expect(assertWarehouseOperationReplay(reader(movements(operation)), { ...input, actorId: 'other' })).rejects.toThrow('WAREHOUSE_OPERATION_REPLAY_CONFLICT');
    await expect(assertWarehouseOperationReplay(reader(movements(operation).slice(0, 1)), input)).rejects.toThrow('WAREHOUSE_OPERATION_REPLAY_CONFLICT');
  });
});
