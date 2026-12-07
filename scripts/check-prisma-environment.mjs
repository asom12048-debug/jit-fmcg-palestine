import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const REQUIRED_PACKAGES = ["prisma", "@prisma/client", "@prisma/engines-version"];
const PLACEHOLDER_HOSTS = new Set(["prisma-engines.internal.example", "example.com"]);
const dryRun = process.argv.includes("--dry-run") || process.env.PRISMA_GENERATE_DRY_RUN === "1";

function fail(message) {
  console.error(`Prisma environment check failed: ${message}`);
  process.exitCode = 2;
}

function packageVersion(name) {
  try {
    return require(`${name}/package.json`).version;
  } catch {
    return null;
  }
}

async function checkClientPath() {
  const schemaPath = path.resolve("prisma/schema.prisma");
  const schema = await readFile(schemaPath, "utf8");
  const generatorMatch = schema.match(/generator\s+client\s*\{([\s\S]*?)\}/m);
  const outputMatch = generatorMatch?.[1].match(/output\s*=\s*"([^"]+)"/);
  if (!outputMatch) {
    fail("generator client output is missing from prisma/schema.prisma.");
    return;
  }

  const outputDir = path.resolve(path.dirname(schemaPath), outputMatch[1]);
  const expectedDir = path.resolve("src/generated/prisma");
  if (outputDir !== expectedDir) {
    fail(`Prisma Client output resolves to ${outputDir}, expected ${expectedDir}.`);
    return;
  }

  const tsconfig = JSON.parse(await readFile("tsconfig.json", "utf8"));
  const alias = tsconfig.compilerOptions?.paths?.["@/*"];
  if (!Array.isArray(alias) || !alias.includes("./src/*")) {
    fail('tsconfig path alias "@/*" must include "./src/*" for Prisma Client imports.');
    return;
  }

  const configuredModule = "@/generated/prisma/client";
  const seedModule = "../src/generated/prisma/client";
  console.log(`Prisma Client output: ${path.relative(process.cwd(), outputDir)}`);
  console.log(`Prisma Client module: ${configuredModule}`);
  console.log(`Prisma seed module: ${seedModule}`);

  if (!dryRun) {
    try {
      await access(path.join(outputDir, "client.ts"), constants.R_OK);
      console.log("Generated Prisma Client entrypoint is readable.");
    } catch {
      console.warn("Prisma Client path is configured correctly; client.ts is not generated yet.");
    }
  }
}

async function checkMirror(mirror, commit) {
  let base;
  try {
    base = new URL(mirror);
  } catch {
    fail("PRISMA_ENGINES_MIRROR must be an absolute URL.");
    return;
  }

  if (!["http:", "https:"].includes(base.protocol)) {
    fail("PRISMA_ENGINES_MIRROR must use HTTP or HTTPS.");
    return;
  }
  if (PLACEHOLDER_HOSTS.has(base.hostname) || base.hostname.endsWith(".example")) {
    if (!dryRun) {
      fail("PRISMA_ENGINES_MIRROR still contains an example hostname.");
      return;
    }
    console.warn("Dry run warning: PRISMA_ENGINES_MIRROR contains an example hostname.");
  }

  const platform = process.platform === "linux" ? "debian-openssl-3.0.x" : process.platform;
  const relative = `all_commits/${commit}/${platform}/schema-engine.gz`;
  const probe = new URL(relative, `${base.toString().replace(/\/$/, "")}/`);
  if (dryRun) {
    console.log(`Dry run engine URL: ${probe}`);
    console.log("Dry run: mirror connectivity was not tested.");
    return;
  }

  const controller = new AbortController();
  const timeoutMs = Number(process.env.PRISMA_MIRROR_CHECK_TIMEOUT_MS ?? 10000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(probe, { method: "HEAD", redirect: "follow", signal: controller.signal });
    if (!response.ok) {
      fail(`mirror probe returned HTTP ${response.status} for ${probe}`);
      return;
    }
    console.log(`Mirror reachable: ${base.origin}`);
    console.log(`Engine artifact available: ${relative}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    fail(`cannot reach the Prisma mirror (${detail}).`);
  } finally {
    clearTimeout(timer);
  }
}

const mirror = process.env.PRISMA_ENGINES_MIRROR?.trim();
if (!mirror && !dryRun) {
  fail("PRISMA_ENGINES_MIRROR is not set.");
} else {
  if (dryRun) console.log("Prisma generation dry run (experimental). No files will be generated.");
  for (const name of REQUIRED_PACKAGES) {
    const version = packageVersion(name);
    if (!version) fail(`required package ${name} is not installed.`);
    else console.log(`${name}: ${version}`);
  }

  const prismaVersion = packageVersion("prisma");
  const clientVersion = packageVersion("@prisma/client");
  if (prismaVersion && clientVersion && prismaVersion !== clientVersion) {
    fail(`Prisma CLI (${prismaVersion}) and client (${clientVersion}) versions do not match.`);
  }

  try {
    await access("prisma/schema.prisma", constants.R_OK);
    await access("prisma.config.ts", constants.R_OK);
    await checkClientPath();
  } catch (error) {
    const detail = error instanceof Error ? ` (${error.message})` : "";
    fail(`Prisma schema, config, client path, or tsconfig is missing or unreadable${detail}.`);
  }

  const engines = require("@prisma/engines-version");
  const commit = engines.enginesVersion;
  if (!commit) fail("could not determine the Prisma engines commit.");
  else if (mirror) await checkMirror(mirror, commit);
  else {
    console.warn("Dry run warning: PRISMA_ENGINES_MIRROR is not set; no engine URL can be planned.");
    console.log(`Engine commit: ${commit}`);
  }
}

if (process.exitCode) process.exit(process.exitCode);
console.log(dryRun ? "Prisma generation dry run passed." : "Prisma environment check passed.");
