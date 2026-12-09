export const publicProductPath = (id: string) => `/products/${encodeURIComponent(id)}`;
export const publicProductMediaPath = (id: string, kind: "cover" | "brand" | "gallery", photo?: string) => `/api/public-product-media?${new URLSearchParams({ id, kind, ...(photo ? { photo } : {}) })}`;
