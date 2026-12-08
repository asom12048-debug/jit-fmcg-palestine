"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cartUnitCount, MAX_CART_QUANTITY, parseCart, serializeCart, setCartQuantity, type CartState } from "@/lib/cart";
import { catalogChoices, catalogMatches } from "@/lib/catalog-facets";
import "./hasad-catalog.css";

type Product = { id: string; name: string; category: string; productType: string | null; brand: string | null; sku: string; unitSize: string; netPrice: string; discountPercentage: string; cashbackPercentage: string };
const cartKey = "jit-retailer-cart";
const money = new Intl.NumberFormat("ar-PS", { style: "currency", currency: "ILS" });
export function WholesaleCatalog({ products, title, initialId, scope }: { products: Product[]; title: string; initialId?: string; scope: string }) {
  const initial = products.find(p => p.id === initialId);
  const [category, setCategory] = useState(initial?.category ?? "");
  const [type, setType] = useState(initial?.productType ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [query, setQuery] = useState(initial?.sku ?? "");
  const [sort, setSort] = useState("");
  const [counts, setCounts] = useState<CartState>({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [status, setStatus] = useState("");
  const favoriteKey = `hasad-catalog-favorites:${scope}`;
  useEffect(() => {
    try { setCounts(parseCart(localStorage.getItem(cartKey))); } catch { setStatus("تعذر قراءة السلة من هذا المتصفح."); }
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? "[]");
      if (Array.isArray(stored)) setFavorites(stored.filter((id): id is string => typeof id === "string"));
    } catch { setFavorites([]); }
    const sync = (event: StorageEvent) => { if (event.key === cartKey || event.key === null) setCounts(parseCart(event.newValue)); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [favoriteKey]);
  const { categories, types, brands } = catalogChoices(products, category, type);
  const rows = catalogMatches(products, { category, type, brand, query }).filter(p => !onlyFavorites || favorites.includes(p.id));
  if (sort) rows.sort((a,b) => (Number(a.netPrice) - Number(b.netPrice)) * (sort === "low" ? 1 : -1));
  function change(product: Product, delta: number) {
    try {
      const cart = parseCart(localStorage.getItem(cartKey));
      const next = setCartQuantity(cart, product.id, (cart[product.id] ?? 0) + delta);
      localStorage.setItem(cartKey, serializeCart(next)); setCounts(next); setStatus(`كمية ${product.name} في السلة: ${next[product.id] ?? 0}.`);
    } catch { setStatus("تعذر حفظ السلة في هذا المتصفح."); }
  }
  function toggleFavorite(product: Product) {
    const included = favorites.includes(product.id);
    const next = included ? favorites.filter(id => id !== product.id) : [...favorites, product.id];
    try { localStorage.setItem(favoriteKey, JSON.stringify(next)); setFavorites(next); setStatus(included ? "تمت إزالة الصنف من المفضلة." : "تم حفظ الصنف في المفضلة على هذا الجهاز."); }
    catch { setStatus("تعذر حفظ المفضلة في هذا المتصفح."); }
  }
  return <section className="store-page wholesale-catalog hasad-catalog" aria-labelledby="browse-title">
    <div className="section-header"><div><h1 id="browse-title">{title}</h1><p>اختَر القسم، ثم النوع والماركة.</p></div><Link className="btn btn-primary" href="/retailer/cart">سلة الطلب ({cartUnitCount(counts)})</Link></div>
    <div className="wholesale-grid"><aside><h2>الأقسام</h2>{["", ...categories].map(c => <button key={c} className={category === c ? "btn btn-primary" : "btn btn-secondary"} type="button" aria-pressed={category === c} onClick={() => { setCategory(c); setType(""); setBrand(""); setQuery(""); }}>{c || "كل الأصناف"}</button>)}</aside>
    <div><div className="wholesale-filters"><label>بحث<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="اسم، ماركة، رمز الصنف" /></label><label>النوع<select value={type} onChange={e => { setType(e.target.value); setBrand(""); }}><option value="">كل الأنواع</option>{types.map(t => <option key={t}>{t}</option>)}</select></label><label>الماركة<select value={brand} onChange={e => setBrand(e.target.value)}><option value="">كل الماركات</option>{brands.map(b => <option key={b}>{b}</option>)}</select></label><label>الترتيب<select value={sort} onChange={e => setSort(e.target.value)}><option value="">ترتيب الكتالوج</option><option value="low">الأقل سعرًا</option><option value="high">الأعلى سعرًا</option></select></label></div>
      <div className="hasad-catalog-tools"><p aria-live="polite">{rows.length} صنف</p><button type="button" className="btn btn-secondary" aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(value => !value)}>المفضلة فقط</button></div><p className="sr-only" role="status">{status}</p>
      <div className="product-grid">{rows.map(p => { const qty = counts[p.id] ?? 0; const favorite = favorites.includes(p.id); return <article className="product-card" key={p.id}>
        <div className="product-visual"><button type="button" className="hasad-favorite" aria-pressed={favorite} aria-label={`المفضلة: ${p.name}`} onClick={() => toggleFavorite(p)}>{favorite ? "♥" : "♡"}</button><span>{p.brand || p.category}</span>{Number(p.discountPercentage) > 0 && <span className="badge badge-success">خصم {p.discountPercentage}%</span>}</div>
        <div className="product-copy"><h3>{p.name}</h3><p>{p.unitSize} · <bdi>{p.sku}</bdi></p><strong>{money.format(Number(p.netPrice))}</strong>{Number(p.cashbackPercentage) > 0 && <p>مكافآت {p.cashbackPercentage}%</p>}</div>
        {qty ? <div className="quantity-control" aria-label={`كمية ${p.name}`}><button type="button" onClick={() => change(p,-1)} aria-label={`إنقاص كمية ${p.name}`}>−</button><output>{qty}</output><button type="button" disabled={qty >= MAX_CART_QUANTITY} onClick={() => change(p,1)} aria-label={`زيادة كمية ${p.name}`}>+</button></div> : <button className="btn btn-primary" type="button" onClick={() => change(p,1)}>أضف للسلة</button>}
      </article>; })}</div>{!rows.length && <p>ما في أصناف مطابقة. غيّر البحث أو الفلاتر.</p>}</div></div>
  </section>;
}
