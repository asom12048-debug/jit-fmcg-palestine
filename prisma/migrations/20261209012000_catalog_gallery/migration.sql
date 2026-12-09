CREATE TABLE "CatalogGalleryImage" (
  "id" UUID PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE CASCADE,
  "slot" INTEGER NOT NULL CHECK ("slot" BETWEEN 1 AND 5),
  "bytes" BYTEA NOT NULL CHECK (octet_length("bytes") BETWEEN 1 AND 768000),
  "mime" TEXT NOT NULL CHECK ("mime" IN ('image/jpeg','image/png','image/webp')),
  UNIQUE ("productId", "slot")
);
