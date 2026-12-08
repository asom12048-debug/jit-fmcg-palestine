import { describe, expect, it } from "vitest";
import { apiErrorResponse, apiSuccess, requestId } from "@/lib/api-response";

describe("API response security", () => {
  it("accepts only UUID request IDs", () => {
    const valid = crypto.randomUUID();
    const endpoint = "https://<scrubbed-url-domain>/api/health";
    expect(requestId(new Request(endpoint, { headers: { "x-request-id": valid } }))).toBe(valid);
    expect(requestId(new Request(endpoint, { headers: { "x-request-id": "attacker-controlled" } }))).not.toBe("attacker-controlled");
  });

  it("returns strict JSON and no-store headers", async () => {
    const response = apiSuccess({ value: 1 });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/i);
    expect((await response.json()).ok).toBe(true);
  });

  it("does not expose unknown internal error messages", async () => {
    const response = apiErrorResponse(500, "INTERNAL_ERROR");
    const body = await response.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).not.toContain("stack");
  });
});
