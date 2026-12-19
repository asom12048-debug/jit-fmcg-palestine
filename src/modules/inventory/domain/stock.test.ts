import { describe, expect, it } from 'vitest';
import { commitReservation, releaseReservation, reserveStock, validateStock } from './stock';

describe('inventory stock invariants', () => {
  it('tracks available units without mutating input', () => {
    const original = Object.freeze({ onHand: 10, reserved: 2 });
    expect(validateStock(original).available).toBe(8);
    expect(reserveStock(original, 3)).toEqual({ position: { onHand: 10, reserved: 5 }, available: 5 });
    expect(original.reserved).toBe(2);
  });
  it('releases only previously reserved units', () => {
    expect(releaseReservation({ onHand: 10, reserved: 4 }, 3)).toEqual({ position: { onHand: 10, reserved: 1 }, available: 9 });
    expect(() => releaseReservation({ onHand: 10, reserved: 1 }, 2)).toThrow(RangeError);
  });
  it('commits reserved units from both balances', () => {
    expect(commitReservation({ onHand: 10, reserved: 4 }, 3)).toEqual({ position: { onHand: 7, reserved: 1 }, available: 6 });
    expect(() => commitReservation({ onHand: 10, reserved: 1 }, 2)).toThrow(RangeError);
  });
  it('rejects overselling and invalid stock states', () => {
    expect(() => reserveStock({ onHand: 5, reserved: 4 }, 2)).toThrow('insufficient available stock');
    expect(() => validateStock({ onHand: 1, reserved: 2 })).toThrow(RangeError);
    expect(() => validateStock({ onHand: -1, reserved: 0 })).toThrow(RangeError);
    expect(() => validateStock({ onHand: 1.5, reserved: 0 })).toThrow(RangeError);
    expect(() => reserveStock({ onHand: 5, reserved: 0 }, 0)).toThrow(RangeError);
    expect(() => reserveStock({ onHand: 5, reserved: 0 }, Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
  it('preserves availability after reserve then release', () => {
    const start = { onHand: 9, reserved: 1 };
    const reserved = reserveStock(start, 4);
    expect(releaseReservation(reserved.position, 4).position).toEqual(start);
  });
});
