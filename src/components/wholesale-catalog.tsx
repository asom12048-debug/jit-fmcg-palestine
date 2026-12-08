"use client";
import Link from "next/link";
import { useState } from "react";
import { cartUnitCount, MAX_CART_QUANTITY, parseCart, serializeCart, setCartQuantity } from "@/lib/cart";
import { catalogChoices, catalogMatches } from "@/lib/catalog-facets";

type Product = { id: string; name: string; category: string; productType: string | null; brand: string | null; sku: string; unitSize: string; netPrice: string; discountPercentage: string };
const key = "jit-retailer-cart";
const money = new Intl.NumberFormat("ar-PS", { style: "currency", currency: "ILS" });
export function WholesaleCatalog({ products, title, initialId }: { products: Product[]; title: string; initialId?: string }) {
  const initial = products.find(p => p.id === initialId);
  const [category, setCategory] = useState(initial?.category ?? "");
  const [type, setType] = useState(initial?.productType ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [query, setQuery] = useState(initial?.sku ?? "");
  const [sort, setSort] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [status, setStatus] = useState("");
  const { categories, types, brands } = catalogChoices(products, category, type);
  const rows = catalogMatches(products, { category, type, brand, query });
  if (sort) rows.sort((a,b) => (Number(a.netPrice) - Number(b.netPrice)) * (sort === "low" ? 1 : -1));
  function add(product: Product) {
    try {
      const cart = parseCart(localStorage.getItem(key));
      if ((cart[product.id] ?? 0) >= MAX_CART_QUANTITY) { setStatus("وصلت للحد الأقصى لهذا الصنف."); return; }
      const next = setCartQuantity(cart, product.id, (cart[product.id] ?? 0) + 1);
      localStorage.setItem(key, serializeCart(next)); setCounts(next); setStatus(`تمت إضافة ${product.name}. إجمالي الطلب ${cartUnitCount(next)}.`);
    } catch { setStatus("تعذر حفظ السلة في هذا المتصفح."); }
  }
  return <section className="store-page wholesale-catalog" aria-labelledby="browse-title"><div className="wholesale-offers"><div><h1 id="browse-title">{title}</h1><Link prefetch={false} href="/retailer">مراجعة السلة وإرسال الطلب</Link></div><p>اختَر القسم، بعدين نوع المنتج والماركة.</p></div><div className="wholesale-grid"><aside><h2>الأقسام</h2>{["", ...categories].map(c => <button key={c} className={category === c ? "btn btn-primary" : "btn btn-secondary"} type="button" aria-pressed={category === c} onClick={() => { setCategory(c); setType(""); setBrand(""); setQuery(""); }}>{c || "الكل"}</button>)}</aside><div><div className="wholesale-filters"><label>بحث<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="اسم، ماركة، رمز الصنف" /></label><label>النوع<select value={type} onChange={e => { setType(e.target.value); setBrand(""); }}><option value="">كل الأنواع</option>{types.map(t => <option key={t}>{t}</option>)}</select></label><label>الماركة<select value={brand} onChange={e => setBrand(e.target.value)}><option value="">كل الماركات</option>{brands.map(b => <option key={b}>{b}</option>)}</select></label><label>الترتيب<select value={sort} onChange={e => setSort(e.target.value)}><option value="">ترتيب الكتالوج</option><option value="low">الأقل سعرًا</option><option value="high">الأعلى سعرًا</option></select></label></div><p role="status">{status}</p><p aria-live="polite">{rows.length} صنف</p><div className="product-grid">{rows.map(p => <article className="product-card" key={p.id}><div className="product-visual">{p.brand || p.category}</div><div className="product-copy"><h3>{p.name}</h3><p>{p.unitSize} · <bdi>{p.sku}</bdi></p><strong>{money.format(Number(p.netPrice))}</strong>{Number(p.discountPercentage) > 0 && <span className="badge badge-success">خصم {p.discountPercentage}%</span>}</div><button className="btn btn-primary" type="button" onClick={() => add(p)}>أضف للسلة{counts[p.id] ? ` (${counts[p.id]})` : ""}</button></article>)}</div>{!rows.length && <p>ما في أصناف مطابقة. غيّر البحث أو الفلاتر.</p>}</div></div></section>;
}
