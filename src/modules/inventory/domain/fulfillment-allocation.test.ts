import { describe, expect, it } from 'vitest';
import { assertAllocationTotals, validateAllocation, type AllocationCandidate, type AllocationOwnership } from './fulfillment-allocation';

const candidate: AllocationCandidate = { fulfillmentId: 'f', orderItemId: 'o', productId: 'p', locationId: 'l', lotId: null, reservedQuantity: 4, pickedQuantity: 0 };
const ownership: AllocationOwnership = { fulfillmentId: 'f', warehouseId: 'w', orderItemId: 'o', productId: 'p', locationId: 'l', locationWarehouseId: 'w', lotId: null, lotWarehouseId: null, lotProductId: null, lotBlocked: false, lotExpiresAt: null };
const now = new Date('2026-01-01T00:00:00Z');
describe('fulfillment allocation boundary', () => {
  it('accepts a valid allocation and split totals', () => {
    expect(() => validateAllocation(candidate, ownership, now)).not.toThrow();
    expect(() => assertAllocationTotals(7, [candidate, { ...candidate, reservedQuantity: 3 }])).not.toThrow();
  });
  it('rejects invalid picked quantities and mismatched totals', () => {
    expect(() => validateAllocation({ ...candidate, pickedQuantity: 5 }, ownership, now)).toThrow(RangeError);
    expect(() => validateAllocation({ ...candidate, pickedQuantity: -1 }, ownership, now)).toThrow(RangeError);
    expect(() => assertAllocationTotals(5, [candidate])).toThrow('allocation quantity mismatch');
  });
  it('rejects mismatched product, location warehouse and blocked or expired lots', () => {
    expect(() => validateAllocation(candidate, { ...ownership, productId: 'other' }, now)).toThrow('ownership mismatch');
    expect(() => validateAllocation(candidate, { ...ownership, locationWarehouseId: 'other' }, now)).toThrow('location warehouse mismatch');
    const lotCandidate = { ...candidate, lotId: 'lot' };
    const lotOwner = { ...ownership, lotId: 'lot', lotWarehouseId: 'w', lotProductId: 'p' };
    expect(() => validateAllocation(lotCandidate, { ...lotOwner, lotBlocked: true }, now)).toThrow('lot unavailable');
    expect(() => validateAllocation(lotCandidate, { ...lotOwner, lotExpiresAt: now }, now)).toThrow('lot unavailable');
  });
});
