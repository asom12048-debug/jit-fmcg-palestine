export type StockPosition = Readonly<{
  onHand: number;
  reserved: number;
}>;

export type StockDecision = Readonly<{
  position: StockPosition;
  available: number;
}>;

function quantity(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${field} must be a non-negative safe integer`);
  }
  return value;
}

export function validateStock(position: StockPosition): StockDecision {
  const onHand = quantity(position.onHand, 'onHand');
  const reserved = quantity(position.reserved, 'reserved');
  if (reserved > onHand) throw new RangeError('reserved cannot exceed onHand');
  return { position: { onHand, reserved }, available: onHand - reserved };
}

export function reserveStock(position: StockPosition, units: number): StockDecision {
  const current = validateStock(position);
  quantity(units, 'units');
  if (units === 0) throw new RangeError('reservation must be positive');
  if (units > current.available) throw new RangeError('insufficient available stock');
  return validateStock({ onHand: current.position.onHand, reserved: current.position.reserved + units });
}

export function releaseReservation(position: StockPosition, units: number): StockDecision {
  const current = validateStock(position);
  quantity(units, 'units');
  if (units === 0) throw new RangeError('release must be positive');
  if (units > current.position.reserved) throw new RangeError('cannot release more than reserved');
  return validateStock({ onHand: current.position.onHand, reserved: current.position.reserved - units });
}

export function commitReservation(position: StockPosition, units: number): StockDecision {
  const current = validateStock(position);
  quantity(units, 'units');
  if (units === 0) throw new RangeError('commit must be positive');
  if (units > current.position.reserved) throw new RangeError('cannot commit more than reserved');
  return validateStock({ onHand: current.position.onHand - units, reserved: current.position.reserved - units });
}
