ALTER TABLE "CatalogGalleryImage" ADD COLUMN "sortOrder" INTEGER CHECK ("sortOrder" BETWEEN 1 AND 5);
UPDATE "CatalogGalleryImage" SET "sortOrder" = "slot";
