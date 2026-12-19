// Public contract only: no ORM or persistence entities.
export type InventoryItemId = string & { readonly __inventoryItemId: unique symbol };
export type InventoryReservationId = string & { readonly __inventoryReservationId: unique symbol };

export type InventoryReservationRequestedV1 = Readonly<{
  version: 1;
  reservationId: InventoryReservationId;
  itemId: InventoryItemId;
  units: number;
  idempotencyKey: string;
}>;

export type InventoryReservationResultV1 = Readonly<{
  version: 1;
  reservationId: InventoryReservationId;
  status: 'reserved' | 'rejected';
  reason?: 'insufficient_stock' | 'invalid_request';
}>;
