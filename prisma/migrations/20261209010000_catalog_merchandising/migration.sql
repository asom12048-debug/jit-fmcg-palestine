ALTER TABLE "StorefrontProduct" ADD COLUMN "description" TEXT, ADD COLUMN "imageUrl" TEXT;

CREATE TABLE "StorefrontBrandMedia" (
  "brand" TEXT PRIMARY KEY,
  "imageUrl" TEXT NOT NULL
);
