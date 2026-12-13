import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError } from "@/lib/authorize";
import { recordReceivablePayment } from "@/lib/accounting-receivables";

export async function POST(request: Request) {
 try {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE");
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > 16_384) throw new HttpError(413, "PAYLOAD_TOO_LARGE");
  const result = await recordReceivablePayment(await request.json().catch(() => { throw new HttpError(400, "VALIDATION_ERROR"); }));
  return apiSuccess(result, { request, status: result.replayed ? 200 : 201 });
 } catch (error) { return apiError(error, request); }
}
