import { requestId } from "@/lib/api-response";
import { apiError, requireRole } from "@/lib/authorize";

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT"]);
    const source = new URL(request.url);
    const target = new URL("../export-range", source);
    const date = source.searchParams.get("date");
    if (date) {
      target.searchParams.set("startDate", date);
      target.searchParams.set("endDate", date);
    }
    const warehouseId = source.searchParams.get("warehouseId");
    const paymentMethod = source.searchParams.get("paymentMethod");
    if (warehouseId) target.searchParams.set("warehouseId", warehouseId);
    if (paymentMethod) target.searchParams.set("paymentMethod", paymentMethod);
    const id = requestId(request);
    return new Response(null, { status: 307, headers: { location: target.toString(), "x-request-id": id, "cache-control": "no-store" } });
  } catch (error) {
    return apiError(error, request);
  }
}
