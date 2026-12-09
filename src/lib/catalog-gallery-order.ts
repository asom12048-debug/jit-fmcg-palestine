import { CATALOG_GALLERY_LIMIT, isCatalogGalleryId } from "./catalog-gallery-path";

export function moveGalleryImage(ids: readonly string[], from: string, to: string): string[] {
  const start = ids.indexOf(from), end = ids.indexOf(to);
  if (start < 0 || end < 0 || start === end) return [...ids];
  const next = [...ids];
  next.splice(start, 1);
  next.splice(end, 0, from);
  return next;
}

export function validGalleryOrder(value: unknown): value is string[] {
  return Array.isArray(value) && value.length >= 2 && value.length <= CATALOG_GALLERY_LIMIT && value.every(id => typeof id === "string" && isCatalogGalleryId(id) && id === id.toLowerCase()) && new Set(value).size === value.length;
}

export function sameGalleryOrder(a: readonly string[], b: readonly string[]) { return a.length === b.length && a.every((id, index) => id === b[index]); }
