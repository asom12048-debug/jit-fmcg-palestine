export type ProcurementLine = {
  productId: string;
  sku: string;
  name: string;
  unitSize: string;
  quantity: number;
  orderCount: number;
};

export type ProcurementSupplier = {
  supplierId: string;
  supplier: string;
  phone: string | null;
  contactPerson: string | null;
  products: ProcurementLine[];
  totalQuantity: number;
};

type ProcurementItem = {
  orderId: string;
  productId: string;
  quantity: number;
  product: {
    sku: string;
    name: string;
    unitSize: string;
    supplierId: string;
    supplier: { name: string; phone: string | null; contactPerson: string | null };
  };
};

export function buildProcurementSummary(items: ProcurementItem[]): ProcurementSupplier[] {
  const suppliers = new Map<string, { supplierId: string; supplier: string; phone: string | null; contactPerson: string | null; products: Map<string, ProcurementLine> }>();

  for (const item of items) {
    const group = suppliers.get(item.product.supplierId) ?? {
      supplierId: item.product.supplierId,
      supplier: item.product.supplier.name,
      phone: item.product.supplier.phone,
      contactPerson: item.product.supplier.contactPerson,
      products: new Map<string, ProcurementLine>(),
    };
    const line = group.products.get(item.productId) ?? {
      productId: item.productId,
      sku: item.product.sku,
      name: item.product.name,
      unitSize: item.product.unitSize,
      quantity: 0,
      orderCount: 0,
    };
    line.quantity += item.quantity;
    line.orderCount += 1;
    group.products.set(item.productId, line);
    suppliers.set(item.product.supplierId, group);
  }

  return [...suppliers.values()].map((group) => {
    const products = [...group.products.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name, "ar"));
    return { ...group, products, totalQuantity: products.reduce((sum, product) => sum + product.quantity, 0) };
  }).sort((a, b) => b.totalQuantity - a.totalQuantity || a.supplier.localeCompare(b.supplier, "ar"));
}
