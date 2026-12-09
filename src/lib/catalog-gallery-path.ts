export const CATALOG_GALLERY_LIMIT = 5;
export const catalogGalleryPath = (id: string) => `/api/catalog-gallery/${encodeURIComponent(id)}`;
export const isCatalogGalleryId = (id: string) => id.length === 36 && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
