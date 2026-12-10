import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const grants = z.array(z.object({ adminId: id, warehouseIds: z.array(id).min(1).max(100) }).strict()).max(1000).superRefine((rows, ctx) => {
  if (new Set(rows.map(row => row.adminId)).size !== rows.length) ctx.addIssue({ code: "custom", message: "Duplicate administrator" });
});

// Shared by the server and staging preflight. Never include raw configuration in errors.
export function parseSignatureWarehouseGrants(raw: string | undefined) {
  if (!raw || raw.length > 256_000) return null;
  try {
    const parsed = grants.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

export function signatureWarehouseIds(adminId: string): string[] {
  return parseSignatureWarehouseGrants(process.env.DELIVERY_SIGNATURE_WAREHOUSE_GRANTS)?.find(row => row.adminId === adminId)?.warehouseIds ?? [];
}
