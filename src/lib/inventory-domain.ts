export type StockBucket = "AVAILABLE" | "RESERVED" | "PICKED" | "LOADED" | "QUARANTINE" | "DAMAGED";

export type StockState = Readonly<Record<StockBucket, number>>;

export type InventoryCommand =
  | { type: "RECEIVE"; quantity: number }
  | { type: "RESERVE"; quantity: number }
  | { type: "RELEASE_RESERVATION"; quantity: number }
  | { type: "PICK"; quantity: number }
  | { type: "LOAD"; quantity: number }
  | { type: "DELIVER"; quantity: number }
  | { type: "RETURN_TO_QUARANTINE"; quantity: number }
  | { type: "RESTOCK_FROM_QUARANTINE"; quantity: number }
  | { type: "DAMAGE_FROM_QUARANTINE"; quantity: number };

export class InventoryRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InventoryRuleError";
  }
}

export const emptyStock = (): StockState => ({
  AVAILABLE: 0,
  RESERVED: 0,
  PICKED: 0,
  LOADED: 0,
  QUARANTINE: 0,
  DAMAGED: 0,
});

function assertQuantity(quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new InventoryRuleError("الكمية يجب أن تكون عددًا صحيحًا موجبًا");
  }
}

function move(state: StockState, from: StockBucket, to: StockBucket, quantity: number): StockState {
  assertQuantity(quantity);
  if (state[from] < quantity) throw new InventoryRuleError(`الكمية غير كافية في حالة ${from}`);
  return { ...state, [from]: state[from] - quantity, [to]: state[to] + quantity };
}

export function applyInventoryCommand(state: StockState, command: InventoryCommand): StockState {
  assertQuantity(command.quantity);
  switch (command.type) {
    case "RECEIVE":
      return { ...state, AVAILABLE: state.AVAILABLE + command.quantity };
    case "RESERVE":
      return move(state, "AVAILABLE", "RESERVED", command.quantity);
    case "RELEASE_RESERVATION":
      return move(state, "RESERVED", "AVAILABLE", command.quantity);
    case "PICK":
      return move(state, "RESERVED", "PICKED", command.quantity);
    case "LOAD":
      return move(state, "PICKED", "LOADED", command.quantity);
    case "DELIVER":
      if (state.LOADED < command.quantity) throw new InventoryRuleError("الحمولة لا تكفي لإتمام التسليم");
      return { ...state, LOADED: state.LOADED - command.quantity };
    case "RETURN_TO_QUARANTINE":
      return move(state, "LOADED", "QUARANTINE", command.quantity);
    case "RESTOCK_FROM_QUARANTINE":
      return move(state, "QUARANTINE", "AVAILABLE", command.quantity);
    case "DAMAGE_FROM_QUARANTINE":
      return move(state, "QUARANTINE", "DAMAGED", command.quantity);
  }
}

export function physicalOnHand(state: StockState): number {
  return state.AVAILABLE + state.RESERVED + state.PICKED + state.LOADED + state.QUARANTINE + state.DAMAGED;
}

export function assertStockState(state: StockState) {
  for (const [bucket, value] of Object.entries(state)) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new InventoryRuleError(`رصيد غير صالح في ${bucket}`);
    }
  }
}
