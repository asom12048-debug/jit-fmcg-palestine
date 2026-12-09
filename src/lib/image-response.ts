import { requestId } from "@/lib/api-response";

export function missingImage(request: Request) {
  return new Response(null, { status: 404, headers: { "Cache-Control": "no-store", "x-request-id": requestId(request) } });
}

export function imageResponse(request: Request, bytes: Uint8Array, mime: string, cacheControl = "private, no-store") {
  return new Response(Uint8Array.from(bytes), { headers: {
    "Content-Type": mime,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
    "x-request-id": requestId(request),
  } });
}
