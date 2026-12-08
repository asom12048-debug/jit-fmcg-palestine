import { z } from "zod";
import { apiEnvelopeSchema, type ApiEnvelope } from "@/contracts/api";

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly requestId: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) { super(message); }
}

export type ApiClientOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  timeoutMs?: number;
};

export async function apiRequest<T>(url: string, schema: z.ZodType<T>, options: ApiClientOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  try {
    const response = await fetch(url, {
      ...options,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      headers: {
        accept: "application/json",
        ...(options.body === undefined ? {} : { "content-type": "application/json" }),
        ...options.headers,
      },
      signal: options.signal ?? controller.signal,
      credentials: "same-origin",
    });
    const raw: unknown = await response.json().catch(() => undefined);
    const parsed: ApiEnvelope<T> = apiEnvelopeSchema(schema).parse(raw);
    if (!parsed.ok) throw new ApiClientError(parsed.error.code, parsed.error.message, parsed.requestId, response.status, parsed.error.details);
    if (!response.ok) throw new ApiClientError("HTTP_ERROR", "تعذر إكمال الطلب.", parsed.requestId, response.status);
    return parsed.data;
  } finally {
    clearTimeout(timeout);
  }
}
