import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const apiRoot = join(process.cwd(), "src/app/api");

function routeFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? routeFiles(path) : name === "route.ts" ? [path] : [];
  });
}

describe("API route response contract", () => {
  for (const file of routeFiles(apiRoot)) {
    const path = relative(process.cwd(), file).replaceAll("\\", "/");
    if (path.includes("/auth/[...nextauth]/")) continue;

    it(`${path} يمرر معرف التتبع أو يستخدم عقد الاستجابة الموحد`, () => {
      const source = readFileSync(file, "utf8");
      const isFileResponse = source.toLowerCase().includes("content-disposition");
      const isHealthResponse = path.endsWith("api/health/route.ts");
      const usesUnifiedSuccess = source.includes("apiSuccess(");
      const usesRequestId = source.includes("requestId(") || source.toLowerCase().includes("x-request-id");
      const usesTrackedImage = source.includes('from "@/lib/image-response"') && /\bimageResponse\(request,/.test(source) && /\bmissingImage\(request\)/.test(source);
      expect(usesUnifiedSuccess || usesRequestId || usesTrackedImage || isFileResponse || isHealthResponse).toBe(true);
      if (source.includes("apiError(")) expect(source).not.toMatch(/apiError\((error|e)\)\s*[;}]/);
    });
  }
});
