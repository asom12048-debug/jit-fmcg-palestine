import { describe, expect, it } from "vitest";
import { credentialVersion, matchesCredentialVersion } from "@/lib/auth-credential-version";

const secret = "test-only-secret-not-for-production";

describe("credential version for auth migration", () => {
  it("keeps the same stamp for an unchanged password hash", () => {
    const stamp = credentialVersion("hash-a", secret);
    expect(stamp).toMatch(/^[a-f0-9]{64}$/);
    expect(credentialVersion("hash-a", secret)).toBe(stamp);
    expect(matchesCredentialVersion(stamp, "hash-a", secret)).toBe(true);
  });

  it("invalidates old sessions when password hash or secret changes", () => {
    const stamp = credentialVersion("hash-a", secret);
    expect(matchesCredentialVersion(stamp, "hash-b", secret)).toBe(false);
    expect(matchesCredentialVersion(stamp, "hash-a", "another-test-secret")).toBe(false);
  });

  it("rejects malformed and missing session stamps", () => {
    expect(matchesCredentialVersion(null, "hash-a", secret)).toBe(false);
    expect(matchesCredentialVersion("bad", "hash-a", secret)).toBe(false);
    expect(matchesCredentialVersion("z".repeat(64), "hash-a", secret)).toBe(false);
  });

  it("requires a secret", () => {
    expect(() => credentialVersion("hash-a", "")).toThrow("Missing authentication secret");
  });
});
