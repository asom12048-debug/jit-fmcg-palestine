import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const eslintBin = join(process.cwd(), "node_modules", "eslint", "bin", "eslint.js");
const temporaryDirectory = await mkdtemp(join(tmpdir(), "jit-eslint-gate-"));
const invalidFile = join(temporaryDirectory, "intentional-violation.mjs");

try {
  await writeFile(invalidFile, "const intentionallyUnused = true;\n", "utf8");

  const negative = spawnSync(
    process.execPath,
    [eslintBin, "--no-ignore", "--config", join(process.cwd(), "eslint.config.mjs"), "--max-warnings=0", invalidFile],
    { encoding: "utf8" },
  );

  if (negative.status === 0) {
    console.error("ESLint negative gate failed: the intentional violation was accepted.");
    process.exit(1);
  }

  const output = `${negative.stdout ?? ""}\n${negative.stderr ?? ""}`;
  if (!output.includes("no-unused-vars")) {
    console.error("ESLint negative gate failed for an unexpected reason.");
    console.error(output.trim());
    process.exit(1);
  }

  console.log("ESLint negative gate passed: the intentional no-unused-vars violation was rejected.");
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}

const positive = spawnSync(
  process.execPath,
  [eslintBin, ".", "--max-warnings=0"],
  { stdio: "inherit" },
);

if (positive.status !== 0) {
  console.error("ESLint positive gate failed on the clean working tree.");
  process.exit(positive.status ?? 1);
}

console.log("ESLint positive gate passed on the clean working tree.");
