import { describe, expect, it } from "vitest";
import { catalogChoices, catalogMatches } from "../src/lib/catalog-facets";
const base = { category: "المشروبات", unitSize: "250 مل", productType: "عصائر" };
const rows = [{ ...base, name:"عصير برتقال", brand:"قطاف",sku:"J1" },{ ...base,name:"مياه",productType:"مياه",brand:"نبع",sku:"W1" },{ ...base, name:"محارم",category:"ورقيات",productType:null,brand:"نسمة",sku:"P1" }];
describe("catalog facets", () => {
  it("only lists brands from the selected department and type", () => expect(catalogChoices(rows, "المشروبات", "عصائر").brands).toEqual(["قطاف"]));
  it("combines the SKU query with all three facets", () => expect(catalogMatches(rows, { category:"المشروبات", type:"عصائر", brand:"قطاف", query:"j1 250" })).toEqual([rows[0]]));
  it("keeps older products without a type visible in the default catalog", () => expect(catalogMatches(rows,{category:"",type:"",brand:"",query:""})).toEqual(rows));
});
