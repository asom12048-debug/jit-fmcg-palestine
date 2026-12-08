import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const run = (env) => spawnSync(process.execPath, ["scripts/validate-production-env.mjs"], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } });

test("production env validation fails closed when values are absent", () => {
  const result = run({});
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /DATABASE_URL is required/);
  assert.doesNotMatch(result.stderr, /undefined.*password/i);
});

test("production env validation rejects placeholders, superusers, and missing TLS", () => {
  const result = run({ DATABASE_URL: "postgresql://postgres:secret@db.example/prod", AUTH_SECRET: "replace-with-a-long-placeholder-secret", AUTH_TRUST_HOST: "true" });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /superuser-style/);
  assert.match(result.stderr, /must require TLS/);
  assert.match(result.stderr, /placeholder/);
});

test("production env validation accepts least-privilege TLS configuration", () => {
  const result = run({ DATABASE_URL: "postgresql://jit_app:secret@db.example/prod?sslmode=verify-full", AUTH_SECRET: "a-secure-random-value-with-more-than-32-characters", AUTH_TRUST_HOST: "true" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /validation passed/);
  assert.doesNotMatch(result.stdout, /a-secure-random-value/);
});
