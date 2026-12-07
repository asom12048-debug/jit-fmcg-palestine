import { spawnSync } from "node:child_process";
import process from "node:process";
import {
  coverageDirectories,
  forcedFailureCoverageThresholds,
} from "../coverage.config.mjs";

const thresholdArguments = Object.entries(forcedFailureCoverageThresholds).map(
  ([metric, value]) => `--coverage.thresholds.${metric}=${value}`,
);

const result = spawnSync(
  process.execPath,
  [
    "node_modules/vitest/vitest.mjs",
    "run",
    "--config",
    "vitest.fingerprint.config.ts",
    "--coverage",
    ...thresholdArguments,
    `--coverage.reportsDirectory=${coverageDirectories.thresholdFailure}`,
  ],
  {
    cwd: process.cwd(),
    encoding: "utf8",
    env: process.env,
  },
);

const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
process.stdout.write(output);

if (result.error) {
  throw result.error;
}
if (result.status === 0) {
  throw new Error("Expected the forced 100% coverage threshold to fail, but it passed");
}
if (!/threshold|coverage for/i.test(output)) {
  throw new Error(
    `Coverage command failed for an unexpected reason (exit ${result.status})`,
  );
}

console.log("Coverage threshold failure was detected as expected");
