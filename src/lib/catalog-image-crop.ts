export const MAX_CATALOG_SOURCE_BYTES = 12 * 1024 * 1024;
export const MAX_CATALOG_EDGE = 1600;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export function catalogCrop(sw: number, sh: number, width: number, height: number, zoom = 1, horizontal = 50, vertical = 50) {
  if (![sw, sh, width, height].every(n => Number.isInteger(n) && n > 0) || width > MAX_CATALOG_EDGE || height > MAX_CATALOG_EDGE || ![zoom, horizontal, vertical].every(Number.isFinite)) return null;
  const scale = Math.min(sw / width, sh / height) / clamp(zoom, 1, 4);
  const w = Math.min(sw, width * scale), h = Math.min(sh, height * scale);
  return { x: (sw - w) * clamp(horizontal, 0, 100) / 100, y: (sh - h) * clamp(vertical, 0, 100) / 100, w, h };
}
