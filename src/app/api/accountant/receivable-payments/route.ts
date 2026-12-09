import { apiSuccess } from "@/lib/api-response";
import { apiError } from "@/lib/authorize";
import { recordReceivablePayment } from "@/lib/accounting-receivables";

export async function POST(request: Request) {
 try {
  const result = await recordReceivablePayment(await request.json().catch(() => null));
  return apiSuccess(result, { request, status: result.replayed ? 200 : 201 });
 } catch (error) { return apiError(error, request); }
}
