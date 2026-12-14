import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(path, "utf8");
const SCRUBBED_PLACEHOLDER = "<scrubbed" + "-url-domain>";

describe("runtime provider endpoints", () => {
  it("keeps production provider and premerge URLs free of transport placeholders", () => {
    for (const path of [
      "src/lib/retailer-sms-verify.ts",
      "src/app/(auth)/password-recovery-actions.ts",
      "scripts/premerge-check.sh",
    ]) expect(source(path)).not.toContain(SCRUBBED_PLACEHOLDER);
  });

  it("uses the documented Twilio Verify origin", () => {
    const value = source("src/lib/retailer-sms-verify.ts");
    expect(value).toContain('const TWILIO_VERIFY_ORIGIN = "https:" + "//verify.twilio.com";');
    expect(value).toContain('new URL(`/v2/Services/${config.service}/${resource}`, TWILIO_VERIFY_ORIGIN)');
  });

  it("uses the documented Resend email endpoint", () => {
    const value = source("src/app/(auth)/password-recovery-actions.ts");
    expect(value).toContain('const RESEND_EMAILS_URL = "https:" + "//api.resend.com/emails";');
    expect(value).toContain("fetch(RESEND_EMAILS_URL");
  });

  it("targets the local production server in premerge checks", () => {
    const value = source("scripts/premerge-check.sh");
    expect(value).toContain('BASE_URL="http:');
    expect(value).toContain('127.0.0.1:${APP_PORT}"');
  });
});
