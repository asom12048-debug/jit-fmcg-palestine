import { expect, it } from "vitest";
import { imageResponse, missingImage } from "../src/lib/image-response";
import { testRequest } from "./helpers/test-request";

it("tracks successful and missing images without changing the body or cache policy", async () => {
  const request = testRequest("/api/catalog-media");
  const id = "70974e8f-a0c5-4b32-aec4-b31bfd779fed";
  request.headers.set("x-request-id", id);
  const bytes = Uint8Array.of(1, 2, 3);
  const response = imageResponse(request, bytes, "image/png");
  expect(response.headers.get("x-request-id")).toBe(id);
  expect(response.headers.get("content-type")).toBe("image/png");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  const missing = missingImage(request);
  expect(missing.status).toBe(404);
  expect(missing.headers.get("x-request-id")).toBe(id);
  expect(await missing.text()).toBe("");
});
