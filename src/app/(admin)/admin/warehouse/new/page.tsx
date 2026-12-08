import { WarehouseCreateForm } from "@/components/warehouse/warehouse-create-form";

export default function NewWarehousePage() {
  return <main className="warehouse-page"><div className="section-header"><div><p className="eyebrow">إعداد المستودع</p><h2>إنشاء مستودع جديد</h2><p>سينشئ النظام تلقائيًا مناطق الاستلام والتخزين والتجهيز والتحميل والحجر والتالف.</p></div></div><section className="card"><WarehouseCreateForm /></section></main>;
}
