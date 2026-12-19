import { describe, expect, it, vi } from 'vitest';
import { createPrismaUnifiedTransactionRunner } from './prisma-unified-transaction-runner';
import type { UnifiedReservationTransaction } from '../application/unified-reservation';

describe('Prisma unified reservation transaction runner', () => {
  it('uses one Serializable transaction and passes its scoped client to the adapter', async () => {
    const scoped = { marker: 'transaction-client' };
    const transactionCall = vi.fn();
    const $transaction = async <T>(work: (client: typeof scoped) => Promise<T>, options: { isolationLevel: 'Serializable' }): Promise<T> => {
      transactionCall();
      expect(options.isolationLevel).toBe('Serializable');
      return work(scoped);
    };
    const adapt = vi.fn((_client: typeof scoped) => ({}) as UnifiedReservationTransaction);
    const runner = createPrismaUnifiedTransactionRunner({ $transaction }, adapt);
    await expect(runner.serializable(async () => 'ok')).resolves.toBe('ok');
    expect(transactionCall).toHaveBeenCalledOnce();
    expect(adapt).toHaveBeenCalledWith(scoped);
  });
  it('does not retry non-serialization failures', async () => {
    const transactionCall = vi.fn();
    const $transaction = async <T>(_work: (client: object) => Promise<T>, _options: { isolationLevel: 'Serializable' }): Promise<T> => {
      transactionCall();
      throw new Error('allocation insert failed');
    };
    const runner = createPrismaUnifiedTransactionRunner({ $transaction }, () => ({} as UnifiedReservationTransaction));
    await expect(runner.serializable(async () => 'unused')).rejects.toThrow('allocation insert failed');
    expect(transactionCall).toHaveBeenCalledOnce();
  });
  it('propagates a failed write and does not commit a partial transaction in the simulated boundary', async () => {
    const committed: string[] = [];
    const $transaction = async <T>(work: (client: { write: (value: string) => void }) => Promise<T>, options: { isolationLevel: 'Serializable' }): Promise<T> => {
      expect(options.isolationLevel).toBe('Serializable');
      const pending: string[] = [];
      const result = await work({ write: value => pending.push(value) });
      committed.push(...pending);
      return result;
    };
    const runner = createPrismaUnifiedTransactionRunner({ $transaction }, client => ({ client } as unknown as UnifiedReservationTransaction));
    await expect(runner.serializable(async tx => {
      const scoped = tx as unknown as { client: { write: (value: string) => void } };
      scoped.client.write('balance update');
      scoped.client.write('allocation insert');
      throw new Error('injected movement failure');
    })).rejects.toThrow('injected movement failure');
    expect(committed).toEqual([]);
  });
});
