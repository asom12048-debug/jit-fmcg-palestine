"use server";

import { revalidatePath } from "next/cache";
import { changeHasadFavorite } from "@/lib/hasad-account-actions";

export async function changeCatalogFavorite(productId: string, save: boolean) {
  if (typeof productId !== "string" || !productId || productId.length > 128 || typeof save !== "boolean") throw new Error("Invalid favorite selection");
  const data = new FormData();
  data.set("productId", productId);
  data.set("intent", save ? "save" : "remove");
  await changeHasadFavorite(data);
  revalidatePath("/retailer/catalog");
}
