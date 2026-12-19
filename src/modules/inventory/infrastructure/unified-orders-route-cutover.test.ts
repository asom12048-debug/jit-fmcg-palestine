import { afterEach, describe, expect, it } from 'vitest';
import { unifiedOrdersCutoverEnabled } from './unified-orders-route-cutover';

describe('Orders unified reservation cutover gate', () => {
  const original = process.env.ORDERS_UNIFIED_RESERVATION_ENABLED;
  afterEach(() => { if (original === undefined) delete process.env.ORDERS_UNIFIED_RESERVATION_ENABLED; else process.env.ORDERS_UNIFIED_RESERVATION_ENABLED = original; });
  it('defaults to legacy writer unless explicitly enabled', () => {
    delete process.env.ORDERS_UNIFIED_RESERVATION_ENABLED;
    expect(unifiedOrdersCutoverEnabled()).toBe(false);
    process.env.ORDERS_UNIFIED_RESERVATION_ENABLED = 'false';
    expect(unifiedOrdersCutoverEnabled()).toBe(false);
    process.env.ORDERS_UNIFIED_RESERVATION_ENABLED = 'true';
    expect(unifiedOrdersCutoverEnabled()).toBe(true);
  });
});
