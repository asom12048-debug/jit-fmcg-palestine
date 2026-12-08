import { z } from "zod";
import { apiErrorSchema } from "@/contracts/api";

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

const envelopeDiscriminatorSchema = z.object({
  ok: z.boolean(),
  requestId: z.string().uuid(),
}).passthrough();

const successEnvelopeBaseSchema = z.object({
  ok: z.literal(true),
  data: z.unknown(),
  requestId: z.string().uuid(),
}).strict();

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
    const discriminator = envelopeDiscriminatorSchema.parse(raw);

    if (!discriminator.ok) {
      const failure = apiErrorSchema.parse(raw);
      throw new ApiClientError(failure.error.code, failure.error.message, failure.requestId, response.status, failure.error.details);
    }

    const success = successEnvelopeBaseSchema.parse(raw);
    if (!response.ok) throw new ApiClientError("HTTP_ERROR", "تعذر إكمال الطلب.", success.requestId, response.status);
    return schema.parse(success.data);
  } finally {
    clearTimeout(timeout);
  }
}
