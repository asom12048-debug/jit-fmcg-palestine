import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { storefrontProducts } from "@/lib/storefront";
import { changeHasadFavorite } from "@/lib/hasad-account-actions";

export default async function FavoritesPage() {
  const { user } = await requireRole(["RETAILER"]);
  const [products, rows] = await Promise.all([storefrontProducts(), prisma.$queryRaw<{productId: string}[]>`SELECT "productId" FROM "HasadFavorite" WHERE "ownerId" = ${user.id}`]);
  const saved = new Set(rows.map(row => row.productId));
  const visible = products.filter(product => saved.has(product.id));
  const available = products.filter(product => !saved.has(product.id));
  return <section className="card hasad-sheet"><h1>مفضّلة الحساب</h1><p>الأصناف المحفوظة هون بتظهر لما تفتح حسابك من جهاز ثاني.</p>{available.length > 0 && <form action={changeHasadFavorite}><label>الصنف<select name="productId" required defaultValue=""><option value="" disabled>اختَر صنفًا</option>{available.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label><button type="submit" name="intent" value="save" className="btn btn-primary">حفظ بالمفضّلة</button></form>}{visible.length === 0 ? <p>ما في أصناف متاحة محفوظة بعد.</p> : <ul>{visible.map(product => <li key={product.id}><Link href={`/retailer/catalog?product=${encodeURIComponent(product.id)}`}>{product.name}</Link><form action={changeHasadFavorite}><input type="hidden" name="productId" value={product.id} /><button type="submit" name="intent" value="remove" className="btn btn-secondary">إزالة من المفضّلة</button></form></li>)}</ul>}</section>;
}
