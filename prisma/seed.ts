import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, UserRole } from "../src/generated/prisma/client";
import { hash } from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  const passwordHash = await hash("12345678", 12);
  const users = [
    ["admin@jit.ps", "مدير النظام", UserRole.ADMIN],
    ["accountant@jit.ps", "المحاسب الرئيسي", UserRole.ACCOUNTANT],
    ["driver@jit.ps", "السائق أحمد", UserRole.DRIVER],
    ["retailer@jit.ps", "صاحب بقالة الأمانة", UserRole.RETAILER],
  ] as const;
  for (const [email, name, role] of users) {
    await db.user.upsert({ where: { email }, update: { name, role, passwordHash }, create: { email, name, role, passwordHash } });
  }
  const retailer = await db.user.findUniqueOrThrow({ where: { email: "retailer@jit.ps" } });
  await db.retailerStore.upsert({ where: { ownerId: retailer.id }, update: {}, create: { ownerId: retailer.id, shopName: "بقالة الأمانة", city: "نابلس", zone: "رفيديا", address: "شارع المدارس" } });
  const s1 = await db.supplier.upsert({ where: { id: "supplier-beverages" }, update: {}, create: { id: "supplier-beverages", name: "مورد المشروبات الوطني", phone: "0599000001" } });
  const s2 = await db.supplier.upsert({ where: { id: "supplier-food" }, update: {}, create: { id: "supplier-food", name: "مورد الأغذية والسناكات", phone: "0599000002" } });
  const products = [
    ["COLA-24", "كولا 330 مل", "مشروبات", "كرتونة 24 حبة", s1.id, "120", "0", "1"],
    ["WATER-12", "مياه معدنية 1.5 لتر", "مشروبات", "كرتونة 12 زجاجة", s1.id, "42", "2", "1"],
    ["JUICE-24", "عصير برتقال 250 مل", "مشروبات", "كرتونة 24 حبة", s1.id, "76", "3.5", "1.5"],
    ["CHIPS-48", "شيبس ملح 25 غم", "سناكات", "كرتونة 48 كيس", s2.id, "72", "5", "2"],
    ["BISC-36", "بسكويت شاي", "بسكويت", "كرتونة 36 حبة", s2.id, "90", "2", "1.5"],
    ["SUGAR-10", "سكر 1 كغم", "مواد أساسية", "ربطة 10 أكياس", s2.id, "58", "0", "1"],
  ] as const;
  for (const [sku, name, category, unitSize, supplierId, wholesalePrice, discountPercentage, cashbackPercentage] of products) {
    await db.product.upsert({ where: { sku }, update: { name, category, unitSize, supplierId, wholesalePrice, discountPercentage, cashbackPercentage }, create: { sku, name, category, unitSize, supplierId, wholesalePrice, discountPercentage, cashbackPercentage } });
  }
  console.log("Seed complete. Password: 12345678");
}
main().finally(() => db.$disconnect());
