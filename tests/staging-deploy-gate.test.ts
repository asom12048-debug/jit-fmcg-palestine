import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";

const supportsBashDeployment = process.platform !== "win32";

function runGate(target: string, preflightExit: string) {
  const root = mkdtempSync(join(tmpdir(), "staging-gate-"));
  try {
    const scripts = join(root, "scripts"), bin = join(root, "bin"), log = join(root, "steps.log");
    mkdirSync(scripts); mkdirSync(bin);
    writeFileSync(join(scripts, "deploy-staging.sh"), readFileSync("scripts/deploy-staging.sh"));
    writeFileSync(join(scripts, "deploy-production.sh"), 'printf "%s\\n" migrations >> "$GATE_LOG"\n');
    const fakeNode = join(bin, "node");
    writeFileSync(fakeNode, '#!/bin/sh\n[ "$1" = ./node_modules/tsx/dist/cli.mjs ] && [ "$2" = scripts/check-staging-delivery-signature.ts ] || exit 99\nprintf "%s\\n" preflight >> "$GATE_LOG"\nexit "$PREFLIGHT_EXIT"\n');
    chmodSync(fakeNode, 0o755);
    const run = spawnSync("bash", [join(scripts, "deploy-staging.sh")], { cwd: root, env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH ?? ""}`, DEPLOY_TARGET: target, PREFLIGHT_EXIT: preflightExit, GATE_LOG: log }, encoding: "utf8", timeout: 5000 });
    if (run.error) throw run.error;
    let steps = "";
    try { steps = readFileSync(log, "utf8"); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    return { status: run.status, steps };
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
}

describe.skipIf(!supportsBashDeployment)("staging deployment gate", () => {
  it("refuses an unspecified or non-staging target before running any step", () => {
    for (const target of ["", "production"]) expect(runGate(target, "0")).toEqual({ status: 1, steps: "" });
  });
  it("does not run migrations when preflight fails", () => {
    expect(runGate("staging", "1")).toEqual({ status: 1, steps: "preflight\n" });
  });
  it("runs preflight before invoking the existing migration script", () => {
    expect(runGate("staging", "0")).toEqual({ status: 0, steps: "preflight\nmigrations\n" });
  });
});
