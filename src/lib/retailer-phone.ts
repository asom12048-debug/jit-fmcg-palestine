import { z } from "zod";

export function asciiDigits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) - (digit.charCodeAt(0) >= 0x6f0 ? 0x6f0 : 0x660)));
}
export function normalizeRetailerPhone(input: string) {
  const compact = asciiDigits(input.trim()).replace(/[\s().-]/g, "");
  const local = compact.replace(/^(?:\+970|00970|970|0)/, "");
  return /^5[69]\d{7}$/.test(local) ? `+970${local}` : null;
}
const coordinate = z.number().finite();
export const retailerPassword = z.string().min(10).max(72).refine(password => new TextEncoder().encode(password).length <= 72);
export const retailerRegistration = z.object({
  name: z.string().trim().max(120).refine(name => name.split(/\s+/u).length >= 4 && name.split(/\s+/u).every(part => /\p{L}/u.test(part))),
  shopName: z.string().trim().min(2).max(120), city: z.string().trim().min(2).max(80), zone: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(400), latitude: coordinate.min(-90).max(90), longitude: coordinate.min(-180).max(180), password: retailerPassword,
});
