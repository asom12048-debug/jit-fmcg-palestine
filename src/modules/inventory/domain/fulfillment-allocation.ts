// Pure pre-integration checks. This module does not write to Orders or the warehouse ledger.
export type AllocationCandidate = Readonly<{
  fulfillmentId: string;
  orderItemId: string;
  productId: string;
  locationId: string;
  lotId: string | null;
  reservedQuantity: number;
  pickedQuantity: number;
}>;
export type AllocationOwnership = Readonly<{
  fulfillmentId: string;
  warehouseId: string;
  orderItemId: string;
  productId: string;
  locationId: string;
  locationWarehouseId: string;
  lotId: string | null;
  lotWarehouseId: string | null;
  lotProductId: string | null;
  lotBlocked: boolean;
  lotExpiresAt: Date | null;
}>;

export function validateAllocation(candidate: AllocationCandidate, ownership: AllocationOwnership, now: Date): void {
  for (const value of [candidate.fulfillmentId, candidate.orderItemId, candidate.productId, candidate.locationId]) {
    if (!value.trim()) throw new Error('allocation identifier missing');
  }
  if (!Number.isSafeInteger(candidate.reservedQuantity) || candidate.reservedQuantity <= 0 || candidate.reservedQuantity > 2147483647) throw new RangeError('invalid reserved quantity');
  if (!Number.isSafeInteger(candidate.pickedQuantity) || candidate.pickedQuantity < 0 || candidate.pickedQuantity > candidate.reservedQuantity) throw new RangeError('invalid picked quantity');
  if (candidate.fulfillmentId !== ownership.fulfillmentId || candidate.orderItemId !== ownership.orderItemId || candidate.productId !== ownership.productId || candidate.locationId !== ownership.locationId || candidate.lotId !== ownership.lotId) throw new Error('allocation ownership mismatch');
  if (ownership.locationWarehouseId !== ownership.warehouseId) throw new Error('location warehouse mismatch');
  if (candidate.lotId !== null && (ownership.lotWarehouseId !== ownership.warehouseId || ownership.lotProductId !== candidate.productId || ownership.lotBlocked || (ownership.lotExpiresAt !== null && ownership.lotExpiresAt <= now))) throw new Error('lot unavailable');
}

export function assertAllocationTotals(ordered: number, allocations: readonly AllocationCandidate[]): void {
  if (!Number.isSafeInteger(ordered) || ordered <= 0 || ordered > 2147483647) throw new RangeError('invalid ordered quantity');
  const total = allocations.reduce((sum, allocation) => sum + allocation.reservedQuantity, 0);
  if (!Number.isSafeInteger(total) || total !== ordered) throw new Error('allocation quantity mismatch');
}
