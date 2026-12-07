export type ApiErrorBody = {
  ok: false;
  error: { code: string; message: string; details?: unknown };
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

export function requestId(request?: Request) {
  const incoming = request?.headers.get("x-request-id")?.trim();
  return incoming && incoming.length <= 100 ? incoming : crypto.randomUUID();
}

export function apiErrorResponse(status: number, code: string, options: { details?: unknown; request?: Request; id?: string } = {}) {
  const id = options.id ?? requestId(options.request);
  const body: ApiErrorBody = { ok: false, error: { code, message: messages[code] ?? "تعذر إكمال العملية المطلوبة.", ...(options.details === undefined ? {} : { details: options.details }) }, requestId: id };
  return Response.json(body, { status, headers: { "x-request-id": id, "cache-control": "no-store" } });
}

export function apiSuccess<T>(data: T, options: { status?: number; request?: Request; id?: string } = {}) {
  const id = options.id ?? requestId(options.request);
  return Response.json({ ok: true, data, requestId: id }, { status: options.status ?? 200, headers: { "x-request-id": id, "cache-control": "no-store" } });
}

export function apiErrorCode(body: unknown) {
  if (!body || typeof body !== "object") return undefined;
  const value = body as { error?: string | { code?: string } };
  return typeof value.error === "string" ? value.error : value.error?.code;
}
