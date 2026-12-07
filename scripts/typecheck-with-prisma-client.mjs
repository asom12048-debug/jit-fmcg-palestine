import { access, constants } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { checkManifest } from "./prisma-client.mjs";

const clientEntrypoint = "src/generated/prisma/client.ts";

try {
  await access(clientEntrypoint, constants.R_OK);
} catch {
  console.error(`TypeScript check blocked: Prisma Client is missing at ${clientEntrypoint}.`);
  console.error("Generate Prisma Client first with npm run db:generate or npm run typecheck:generated.");
  process.exit(2);
}

try {
  await checkManifest(process.cwd());
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`TypeScript check blocked: Prisma Client does not match the current Schema or generation inputs. ${message}`);
  process.exit(3);
}

const result = spawnSync(process.execPath, ["node_modules/typescript/bin/tsc", "--noEmit"], {
  stdio: "inherit",
  env: process.env,
});
process.exit(result.status ?? 1);
