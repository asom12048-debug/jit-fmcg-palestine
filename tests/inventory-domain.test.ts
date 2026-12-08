import { describe, expect, it } from "vitest";
import { applyInventoryCommand, emptyStock, physicalOnHand, InventoryRuleError } from "@/lib/inventory-domain";

describe("inventory domain", () => {
  it("moves stock through receipt, reservation, picking, loading and delivery", () => {
    let stock = applyInventoryCommand(emptyStock(), { type: "RECEIVE", quantity: 100 });
    stock = applyInventoryCommand(stock, { type: "RESERVE", quantity: 20 });
    stock = applyInventoryCommand(stock, { type: "PICK", quantity: 20 });
    stock = applyInventoryCommand(stock, { type: "LOAD", quantity: 20 });
    stock = applyInventoryCommand(stock, { type: "DELIVER", quantity: 18 });
    stock = applyInventoryCommand(stock, { type: "RETURN_TO_QUARANTINE", quantity: 2 });

    expect(stock).toEqual({ AVAILABLE: 80, RESERVED: 0, PICKED: 0, LOADED: 0, QUARANTINE: 2, DAMAGED: 0 });
    expect(physicalOnHand(stock)).toBe(82);
  });

  it("never allows overselling", () => {
    const stock = applyInventoryCommand(emptyStock(), { type: "RECEIVE", quantity: 5 });
    expect(() => applyInventoryCommand(stock, { type: "RESERVE", quantity: 6 })).toThrow(InventoryRuleError);
  });

  it("requires returned goods to pass through quarantine", () => {
    let stock = applyInventoryCommand(emptyStock(), { type: "RECEIVE", quantity: 10 });
    stock = applyInventoryCommand(stock, { type: "RESERVE", quantity: 2 });
    stock = applyInventoryCommand(stock, { type: "PICK", quantity: 2 });
    stock = applyInventoryCommand(stock, { type: "LOAD", quantity: 2 });
    stock = applyInventoryCommand(stock, { type: "RETURN_TO_QUARANTINE", quantity: 2 });
    stock = applyInventoryCommand(stock, { type: "DAMAGE_FROM_QUARANTINE", quantity: 1 });
    stock = applyInventoryCommand(stock, { type: "RESTOCK_FROM_QUARANTINE", quantity: 1 });

    expect(stock.AVAILABLE).toBe(9);
    expect(stock.DAMAGED).toBe(1);
    expect(stock.QUARANTINE).toBe(0);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 2])("rejects invalid quantity %s", quantity => {
    expect(() => applyInventoryCommand(emptyStock(), { type: "RECEIVE", quantity })).toThrow(InventoryRuleError);
  });
});
