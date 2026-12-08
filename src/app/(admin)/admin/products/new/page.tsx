import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { NewCatalogProductForm } from "@/components/new-catalog-product-form";
import "../catalog-editor.css";
export default async function NewProductPage() {
  await requireRole(["ADMIN"]);
  const suppliers = await prisma.supplier.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  return <section className="card"><Link href="/admin/products">العودة إلى الأصناف والعروض</Link><h1>إضافة صنف بالعلبة</h1><p>العلبة وحدة البيع والمخزون للصنف الجديد. لا يُنشأ رصيد مخزون تلقائيًا ولا يظهر الصنف للتاجر قبل نشره.</p><NewCatalogProductForm suppliers={suppliers} /></section>;
}
