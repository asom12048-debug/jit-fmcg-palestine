export type FacetProduct = { name: string; category: string; productType: string | null; brand: string | null; unitSize: string; sku: string };
const normalize = (value: string) => value.normalize("NFKD").replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/ى/g, "ي").toLowerCase();
const list = (values: (string | null)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))].sort((a,b) => a.localeCompare(b,"ar"));
export function catalogChoices<T extends FacetProduct>(products: readonly T[], category: string, type: string) {
  const inCategory = products.filter(p => !category || p.category === category);
  return { categories: list(products.map(p => p.category)), types: list(inCategory.map(p => p.productType)), brands: list(inCategory.filter(p => !type || type === p.productType).map(p => p.brand)) };
}
export function catalogMatches<T extends FacetProduct>(products: readonly T[], filters: { category: string; type: string; brand: string; query: string }) {
  const terms = normalize(filters.query).trim().split(/\s+/).filter(Boolean);
  return products.filter(p => (!filters.category || p.category === filters.category) && (!filters.type || p.productType === filters.type) && (!filters.brand || p.brand === filters.brand) && terms.every(term => normalize([p.name,p.category,p.productType,p.brand,p.unitSize,p.sku].join(" ")).includes(term)));
}
