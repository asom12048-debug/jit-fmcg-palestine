export type ApiErrorBody = {
  ok: false;
  error: { code: string; message: string; details?: unknown };
  requestId: string;
};

export type ApiSuccessBody<T> = {
  ok: true;
  data: T;
  requestId: string;
};

const messages: Record<string, string> = {
  UNAUTHORIZED: "يلزم تسجيل الدخول للوصول إلى هذه العملية.",
  FORBIDDEN: "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية.",
  VALIDATION_ERROR: "بعض البيانات المرسلة غير صالحة.",
  INTERNAL_ERROR: "حدث خطأ داخلي غير متوقع.",
  P2025: "السجل المطلوب غير موجود.",
  P2002: "توجد قيمة مكررة تخالف قيود النظام.",
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function requestId(request?: Request) {
  const incoming = request?.headers.get("x-request-id")?.trim();
  return incoming && uuidPattern.test(incoming) ? incoming : crypto.randomUUID();
}

export function apiErrorResponse(status: number, code: string, options: { details?: unknown; request?: Request; id?: string } = {}) {
  const id = options.id && uuidPattern.test(options.id) ? options.id : requestId(options.request);
  const body: ApiErrorBody = { ok: false, error: { code, message: messages[code] ?? "تعذر إكمال العملية المطلوبة.", ...(options.details === undefined ? {} : { details: options.details }) }, requestId: id };
  return Response.json(body, { status, headers: { "x-request-id": id, "cache-control": "no-store", "content-type": "application/json; charset=utf-8" } });
}

export function apiSuccess<T>(data: T, options: { status?: number; request?: Request; id?: string } = {}) {
  const id = options.id && uuidPattern.test(options.id) ? options.id : requestId(options.request);
  return Response.json({ ok: true, data, requestId: id }, { status: options.status ?? 200, headers: { "x-request-id": id, "cache-control": "no-store", "content-type": "application/json; charset=utf-8" } });
}

export function apiErrorCode(body: unknown) {
  if (!body || typeof body !== "object") return undefined;
  const value = body as { error?: string | { code?: string } };
  return typeof value.error === "string" ? value.error : value.error?.code;
}

export function apiErrorMessage(body: unknown, fallback: string) {
  if (!body || typeof body !== "object") return fallback;
  const error = (body as { error?: unknown }).error;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error && typeof (error as { message?: unknown }).message === "string") return (error as { message: string }).message;
  return fallback;
}

export function apiData<T>(body: unknown): T {
  if (body && typeof body === "object" && "ok" in body) {
    const envelope = body as ApiSuccessBody<T> | ApiErrorBody;
    if (envelope.ok) return envelope.data;
    throw new Error(envelope.error.message);
  }
  return body as T;
}
