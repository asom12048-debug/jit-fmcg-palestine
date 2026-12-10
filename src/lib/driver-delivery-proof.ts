import { z } from "zod";

// Browser exports a small PNG. Check the signature and IHDR before accepting it.
const png = z.string().max(120_000).refine(value => {
  const prefix = "data:image/png;base64,";
  if (!value.startsWith(prefix)) return false;
  const encoded = value.slice(prefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) return false;
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length < 45 || bytes.toString("base64") !== encoded || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" || bytes.readUInt32BE(8) !== 13 || bytes.toString("ascii", 12, 16) !== "IHDR") return false;
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  return width >= 1 && width <= 640 && height >= 1 && height <= 320 && bytes.subarray(-12).toString("hex") === "0000000049454e44ae426082";
}, "INVALID_DELIVERY_SIGNATURE");

export const driverDeliveryProof = z.object({ recipientName: z.string().trim().min(2).max(100).regex(/^[^\p{Cc}\p{Cf}]+$/u), signatureData: png }).strict();
export type DriverDeliveryProof = z.infer<typeof driverDeliveryProof>;

export function requireDriverProof() {
  return process.env.REQUIRE_DRIVER_DELIVERY_PROOF === "true";
}
