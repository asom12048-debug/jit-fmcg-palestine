import { describe, expect, it } from "vitest";
import { normalizeRetailerPhone, retailerRegistration, retailerPassword } from "../src/lib/retailer-phone";

const input = { name: "اسم أول ثاني رابع", shopName: "متجر تجريبي", city: "مدينة", zone: "المنطقة", address: "وصف مكان المحل", latitude: 31.9, longitude: 35.2, password: "synthetic-password-1" };
describe("retailer phone signup", () => {
  it("uses one key for local, Arabic digit and international formats", () => {
    for (const phone of ["0590000000", "٠٥٩٠٠٠٠٠٠٠", "+970 59 0000000", "00970590000000"]) expect(normalizeRetailerPhone(phone)).toBe("+970590000000");
    for (const phone of ["", "123", "0590000000x", "+12345678900"]) expect(normalizeRetailerPhone(phone)).toBeNull();
  });
  it("requires a complete profile and valid coordinates without coercion", () => {
    expect(retailerRegistration.safeParse(input).success).toBe(true);
    for (const patch of [{ name: "اسم ناقص" }, { latitude: 91 }, { longitude: NaN }, { latitude: null }, { longitude: "" }, { address: "" }]) expect(retailerRegistration.safeParse({ ...input, ...patch }).success).toBe(false);
    expect(retailerPassword.safeParse("م".repeat(37)).success).toBe(false);
  });
});
