import { Prisma } from "@/generated/prisma/client";

export const orderSelect = {
  id: true, status: true, subtotalAmount: true, totalDiscountSaved: true,
  totalCashbackEarned: true, redeemedCashback: true, finalPayableCod: true,
  deliveredAt: true, createdAt: true,
  retailer: { select: { id: true, shopName: true, city: true, zone: true } },
  items: { select: { id: true, productId: true, quantity: true, unitNetPrice: true, earnedCashbackAmount: true, product: { select: { name: true, unitSize: true } } } },
} satisfies Prisma.OrderSelect;

export type SafeOrder = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;
