import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn(), exec: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role, HttpError: class HttpError extends Error { constructor(public status: number, message: string) { super(message); } } }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
import { receivablePaymentInput, recordReceivablePayment } from "../src/lib/accounting-receivables";

const payment = { id: "37f7333a-a9de-4f47-96d6-b4154be927f9", orderId: "order-1", amount: "25.40", method: "CASH", reference: "receipt-1" };
const lock = [{ id: payment.orderId }];
const tx = { $queryRaw: mocks.sql, $executeRaw: mocks.exec };
beforeEach(() => {
 vi.resetAllMocks();
 mocks.role.mockResolvedValue({ user: { id: "bookkeeper" } });
 mocks.transaction.mockImplementation((callback: (db: typeof tx) => unknown) => callback(tx));
 mocks.exec.mockResolvedValue(1);
});

describe("receivable payment ledger", () => {
 it("checks financial roles before opening a transaction", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(recordReceivablePayment(payment)).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["ACCOUNTANT", "ADMIN"]);
  expect(mocks.transaction).not.toHaveBeenCalled();
 });
 it.each(["0", "0.00", "-1", "0.001", "1e3", 1])("rejects invalid money: %s", amount => {
  expect(receivablePaymentInput.safeParse({ ...payment, amount }).success).toBe(false);
 });
 it("locks first and writes an exact amount with the actor and receipt reference", async () => {
  mocks.sql.mockResolvedValueOnce(lock).mockResolvedValueOnce([]).mockResolvedValueOnce([{ eligible: true, remaining: "40.00" }]);
  await expect(recordReceivablePayment(payment)).resolves.toEqual({ replayed: false });
  expect(mocks.transaction.mock.calls[0][1]).toEqual({ isolationLevel: "ReadCommitted" });
  expect(mocks.sql.mock.calls[0][0].join("")).toContain("FOR UPDATE");
  expect(mocks.exec.mock.calls[0].slice(1)).toEqual([payment.id, payment.orderId, "bookkeeper", "25.40", "CASH", "receipt-1"]);
 });
 it("rejects overpayment without writing any row", async () => {
  mocks.sql.mockResolvedValueOnce(lock).mockResolvedValueOnce([]).mockResolvedValueOnce([{ eligible: true, remaining: "25.39" }]);
  await expect(recordReceivablePayment(payment)).rejects.toThrow("PAYMENT_EXCEEDS_BALANCE");
  expect(mocks.exec).not.toHaveBeenCalled();
 });
 it("disallows payment for an order requiring review", async () => {
  mocks.sql.mockResolvedValueOnce(lock).mockResolvedValueOnce([]).mockResolvedValueOnce([{ eligible: false, remaining: "40.00" }]);
  await expect(recordReceivablePayment(payment)).rejects.toThrow("RECEIVABLE_REVIEW_REQUIRED");
  expect(mocks.exec).not.toHaveBeenCalled();
 });
 it("replays the same receipt without writing a second row, but rejects changed inputs", async () => {
  const replay = [{ ...payment, recordedById: "bookkeeper" }];
  mocks.sql.mockResolvedValueOnce(lock).mockResolvedValueOnce(replay).mockResolvedValueOnce(lock).mockResolvedValueOnce(replay);
  await expect(recordReceivablePayment(payment)).resolves.toEqual({ replayed: true });
  await expect(recordReceivablePayment({ ...payment, amount: "10.00" })).rejects.toThrow("PAYMENT_CONFLICT");
  expect(mocks.exec).not.toHaveBeenCalled();
 });
 it("allows an exact final payment and rejects a duplicate receipt reference", async () => {
  mocks.sql.mockResolvedValueOnce(lock).mockResolvedValueOnce([]).mockResolvedValueOnce([{ eligible: true, remaining: "25.40" }]);
  mocks.exec.mockResolvedValueOnce(0);
  await expect(recordReceivablePayment(payment)).rejects.toThrow("PAYMENT_CONFLICT");
  expect(mocks.exec.mock.calls[0][0].join("")).toContain("ON CONFLICT DO NOTHING");
 });
});
