"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { parseHasadCampaign } from "@/lib/hasad-campaign-input";

export async function changeHasadFavorite(data: FormData) {
  const { user } = await requireRole(["RETAILER"]);
  const id = data.get("productId");
  if (typeof id !== "string" || id.length > 128 || !id) return;
  if (data.get("intent") === "remove") {
    await prisma.$executeRaw`DELETE FROM "HasadFavorite" WHERE "ownerId" = ${user.id} AND "productId" = ${id}`;
  } else if (data.get("intent") === "save") {
    await prisma.$executeRaw`INSERT INTO "HasadFavorite" ("ownerId", "productId") SELECT ${user.id}, "id" FROM "Product" WHERE "id" = ${id} AND "isActive" ON CONFLICT DO NOTHING`;
  }
  revalidatePath("/retailer/favorites");
}

export async function readHasadOrderNotice(data: FormData) {
  const { user } = await requireRole(["RETAILER"]);
  const id = data.get("orderId");
  const status = data.get("status");
  if (typeof id !== "string" || id.length > 128 || typeof status !== "string" || status.length > 64) return;
  await prisma.$executeRaw`INSERT INTO "HasadOrderRead" ("ownerId", "orderId", "status") SELECT ${user.id}, o."id", o."status"::text FROM "Order" o JOIN "RetailerStore" r ON r."id" = o."retailerId" WHERE o."id" = ${id} AND r."ownerId" = ${user.id} AND o."status"::text = ${status} ON CONFLICT ("ownerId", "orderId") DO UPDATE SET "status" = EXCLUDED."status"`;
  revalidatePath("/retailer/notifications");
}

export async function addHasadCampaign(data: FormData) {
  await requireRole(["ADMIN"]);
  const input = parseHasadCampaign(data);
  if (!input) redirect("/admin/campaigns?error=schedule");
  await prisma.$executeRaw`INSERT INTO "HasadCampaign" ("id", "title", "description", "startsAt", "endsAt") VALUES (${randomUUID()}, ${input.title}, ${input.description}, ${input.startsAt}, ${input.endsAt})`;
  revalidatePath("/admin/campaigns");
  revalidatePath("/retailer/campaigns");
  redirect("/admin/campaigns");
}

export async function setHasadCampaignEnabled(data: FormData) {
  await requireRole(["ADMIN"]);
  const id = data.get("id");
  const enabled = data.get("enabled");
  if (typeof id !== "string" || id.length > 128 || (enabled !== "true" && enabled !== "false")) return;
  await prisma.$executeRaw`UPDATE "HasadCampaign" SET "enabled" = ${enabled === "true"} WHERE "id" = ${id}`;
  revalidatePath("/admin/campaigns");
  revalidatePath("/retailer/campaigns");
}
