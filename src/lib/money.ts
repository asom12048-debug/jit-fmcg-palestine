import { Prisma } from "@/generated/prisma/client";

type DecimalInput = Prisma.Decimal | string | number;

export const D = (value: DecimalInput) => new Prisma.Decimal(value);
export const money = (value: DecimalInput) =>
  D(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
export const pct = (base: DecimalInput, percentage: DecimalInput) =>
  D(base).mul(D(percentage)).div(100);
export const netPrice = (wholesale: DecimalInput, discount: DecimalInput) =>
  money(D(wholesale).minus(pct(wholesale, discount)));
export const nis = (value: DecimalInput) => `₪${D(value).toFixed(2)}`;
