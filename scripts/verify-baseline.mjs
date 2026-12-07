import { spawnSync } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const steps = [
  ["Tracked-file secret guard", ["run", "security:tracked-files"]],
  ["Prisma preflight tests", ["run", "test:prisma-preflight"]],
  ["Generate Prisma Client", ["run", "db:generate"]],
  ["Verify Prisma Client fingerprint", ["run", "db:check-client"]],
  ["TypeScript", ["run", "typecheck"]],
  ["Tests and coverage", ["run", "test:coverage"]],
  ["Production build", ["run", "build"]]
];

for (const [label, args] of steps) {
  console.log(`\n=== ${label} ===`);
  const result = spawnSync(npm, args, { stdio: "inherit", env: process.env });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log("\nPhase 0 baseline verification passed.");
