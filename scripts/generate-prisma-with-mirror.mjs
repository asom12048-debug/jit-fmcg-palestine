import { spawnSync } from "node:child_process";

function run(args) {
  return spawnSync(process.execPath, args, { stdio: "inherit", env: process.env });
}

const dryRun = process.argv.includes("--dry-run") || process.env.PRISMA_GENERATE_DRY_RUN === "1";
const check = run(["scripts/check-prisma-environment.mjs", ...(dryRun ? ["--dry-run"] : [])]);
if (check.status !== 0) process.exit(check.status ?? 2);
if (dryRun) {
  console.log("Dry run complete: prisma generate was not executed and no generated files were changed.");
  process.exit(0);
}

const testScript = process.env.NODE_ENV === "test" ? process.env.PRISMA_GENERATE_TEST_SCRIPT : undefined;
const generateArgs = testScript
  ? [testScript]
  : ["node_modules/prisma/build/index.js", "generate"];
const result = run(generateArgs);
if (result.status !== 0) {
  console.error(`Prisma Client generation failed with exit code ${result.status ?? 1}.`);
}
process.exit(result.status ?? 1);
