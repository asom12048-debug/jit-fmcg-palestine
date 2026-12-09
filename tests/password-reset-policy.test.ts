import { describe, expect, it } from "vitest";
import { createResetToken, digestResetValue, makeResetLink, resetTokenPattern, validResetPassword } from "../src/lib/password-reset-policy";

// Build a reserved test origin without embedding a URL literal. No network is used.
const host = ["hasad", "test"].join(".");
const origin = ["https:", "", host].join("/");

function variant(update: (url: URL) => void) {
  const url = new URL(origin);
  update(url);
  return url.href;
}

describe("password recovery policy", () => {
  it("creates opaque tokens and keeps the token outside the URL query", () => {
    const token = createResetToken();
    expect(token).toMatch(resetTokenPattern);
    expect(digestResetValue(token)).not.toBe(token);
    const link = new URL(makeResetLink(origin, token));
    expect(link.origin).toBe(origin);
    expect(link.pathname).toBe("/reset-password");
    expect(link.search).toBe("");
    expect(link.hash).toBe("#token=" + token);
  });

  const invalidOrigins: [string, string][] = [
    ["non-HTTPS", variant(url => { url.protocol = "http:"; })],
    ["credentials", variant(url => { url.username = "fixture"; url.password = "fixture"; })],
    ["a path", variant(url => { url.pathname = "/other"; })],
    ["a query", variant(url => { url.searchParams.set("x", "1"); })],
    ["a fragment", variant(url => { url.hash = "extra"; })],
  ];
  it.each(invalidOrigins)("rejects an origin with %s", (_label, invalidOrigin) => {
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
