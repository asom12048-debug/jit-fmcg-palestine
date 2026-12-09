import { describe, expect, it } from "vitest";
import { createResetToken, digestResetValue, makeResetLink, resetTokenPattern, validResetPassword } from "../src/lib/password-reset-policy";

// Synthetic origin; these tests only parse URLs and do not make network requests.
const host = ["hasad", "test"].join(".");
const origin = `<scrubbed-url-domain>;

describe("password recovery policy", () => {
  it("creates opaque tokens and keeps the token outside the URL query", () => {
    const token = createResetToken();
    expect(token).toMatch(resetTokenPattern);
    expect(digestResetValue(token)).not.toBe(token);
    const link = new URL(makeResetLink(origin, token));
    expect(link.origin).toBe(origin);
    expect(link.pathname).toBe("/reset-password");
    expect(link.search).toBe("");
    expect(link.hash).toBe(`#token=${token}`);
  });
  it.each([
    ["non-HTTPS", `<scrubbed-url-domain>],
    ["credentials", `<scrubbed-url-domain>],
    ["a path", `${origin}/other`],
    ["a query", `${origin}/?x=1`],
    ["a fragment", `${origin}/#extra`],
  ])("rejects an origin with %s", (_label, invalidOrigin) => {
    expect(() => makeResetLink(invalidOrigin, createResetToken())).toThrow("Invalid password recovery configuration");
  });
  it("rejects a malformed token even with a valid origin", () => {
    expect(() => makeResetLink(origin, "invalid")).toThrow("Invalid password recovery configuration");
  });
  it("enforces matching passwords and the bcrypt byte ceiling", () => {
    expect(validResetPassword("x".repeat(12), "x".repeat(12))).toBe(true);
    expect(validResetPassword("x".repeat(11), "x".repeat(11))).toBe(false);
    expect(validResetPassword("x".repeat(12), "y".repeat(12))).toBe(false);
    expect(validResetPassword("ش".repeat(37), "ش".repeat(37))).toBe(false);
  });
});
