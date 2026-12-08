import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;
type Bucket = "AVAILABLE" | "RESERVED" | "PICKED" | "LOADED" | "QUARANTINE" | "DAMAGED";

export async function incrementStockBalance(transaction: Tx, input: { warehouseId: string; locationId: string; productId: string; lotId: string | null; bucket: Bucket; quantity: number }) {
  const existing = await transaction.stockBalance.findFirst({ where: { locationId: input.locationId, productId: input.productId, lotId: input.lotId, bucket: input.bucket } });
  if (existing) {
    const balance = await transaction.stockBalance.update({ where: { id: existing.id }, data: { quantity: { increment: input.quantity }, version: { increment: 1 } } });
    return { balance, previousQuantity: existing.quantity };
  }
  const balance = await transaction.stockBalance.create({ data: input });
  return { balance, previousQuantity: 0 };
}
