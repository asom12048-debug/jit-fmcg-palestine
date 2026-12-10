import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const grants = z.array(z.object({ adminId: id, warehouseIds: z.array(id).min(1).max(100) }).strict()).max(1000).superRefine((rows, ctx) => {
  if (new Set(rows.map(row => row.adminId)).size !== rows.length) ctx.addIssue({ code: "custom", message: "Duplicate administrator" });
});

// Server-only deployment configuration. Missing or invalid configuration denies access.
export function signatureWarehouseIds(adminId: string): string[] {
  const raw = process.env.DELIVERY_SIGNATURE_WAREHOUSE_GRANTS;
  if (!raw || raw.length > 256_000) return [];
  try {
    const parsed = grants.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.find(row => row.adminId === adminId)?.warehouseIds ?? [] : [];
  } catch { return []; }
}
