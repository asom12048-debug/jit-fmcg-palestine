export const CATALOG_IMAGE_MAX_BYTES = 750 * 1024;
export const CATALOG_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export function detectCatalogImage(bytes: Uint8Array): (typeof CATALOG_IMAGE_TYPES)[number] | null {
  if (bytes.length < 16 || bytes.length > CATALOG_IMAGE_MAX_BYTES) return null;
  const matches = (at: number, signature: number[]) => signature.every((value, i) => bytes[at + i] === value);
  if (matches(0, [137,80,78,71,13,10,26,10]) && matches(12, [73,72,68,82])) return "image/png";
  if (matches(0, [255,216,255]) && matches(bytes.length - 2, [255,217])) return "image/jpeg";
  if (matches(0, [82,73,70,70]) && matches(8, [87,69,66,80]) && (matches(12, [86,80,56,32]) || matches(12, [86,80,56,76]) || matches(12, [86,80,56,88]))) return "image/webp";
  return null;
}
