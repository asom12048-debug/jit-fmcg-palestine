import { describe, expect, it } from "vitest";
import { createResetToken, digestResetValue, makeResetLink, resetTokenPattern, validResetPassword } from "../src/lib/password-reset-policy";

describe("password recovery policy", () => {
  it("creates opaque tokens and keeps the token outside the URL query", () => {
    const token = createResetToken();
    expect(token).toMatch(resetTokenPattern);
    expect(digestResetValue(token)).not.toBe(token);
    const link = new URL(makeResetLink("https://<scrubbed-url-domain>", token));
    expect(link.pathname).toBe("/reset-password");
    expect(link.search).toBe("");
    expect(link.hash).toBe(`#token=${token}`);
  });
  it("rejects non-HTTPS, credentials, paths and malformed tokens", () => {
    const token = createResetToken();
    for (const origin of ["http://<scrubbed-url-domain>", "https://<scrubbed-url-domain>", "https://<scrubbed-url-domain>/other", "https://<scrubbed-url-domain>?x=1"]) expect(() => makeResetLink(origin, token)).toThrow();
    expect(() => makeResetLink("https://<scrubbed-url-domain>", "invalid")).toThrow();
  });
  it("enforces matching passwords and the bcrypt byte ceiling", () => {
    expect(validResetPassword("x".repeat(12), "x".repeat(12))).toBe(true);
    expect(validResetPassword("x".repeat(11), "x".repeat(11))).toBe(false);
    expect(validResetPassword("x".repeat(12), "y".repeat(12))).toBe(false);
    expect(validResetPassword("ش".repeat(37), "ش".repeat(37))).toBe(false);
  });
});
