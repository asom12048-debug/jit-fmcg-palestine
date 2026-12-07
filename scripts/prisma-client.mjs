import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";


const inputFiles = [
  "prisma/schema.prisma",
  "prisma.config.ts",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
];

async function hashFiles(root, files) {
  const hash = createHash("sha256");
  for (const relativePath of [...files].sort()) {
    hash.update(relativePath);
    hash.update("\0");
    hash.update(await readFile(path.join(root, relativePath)));
    hash.update("\0");
  }
  return hash.digest("hex");
}

async function generatedFiles(root, directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await generatedFiles(root, absolute)));
    } else if (entry.name !== ".client-manifest.json") {
      files.push(path.relative(root, absolute));
    }
  }
  return files.sort();
}

async function outputHash(root, outputDir) {
  return hashFiles(root, await generatedFiles(root, outputDir));
}

export async function writeManifest(root = process.cwd()) {
  const outputDir = path.join(root, "src/generated/prisma");
  const manifestPath = path.join(outputDir, ".client-manifest.json");
  const manifest = {
    formatVersion: 1,
    prismaVersion: JSON.parse(
      await readFile(path.join(root, "node_modules/prisma/package.json"), "utf8"),
    ).version,
    inputHash: await hashFiles(root, inputFiles),
    outputHash: await outputHash(root, outputDir),
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Prisma Client manifest written: ${manifest.inputHash.slice(0, 12)}`);
}

export async function checkManifest(root = process.cwd()) {
  const outputDir = path.join(root, "src/generated/prisma");
  const manifestPath = path.join(outputDir, ".client-manifest.json");
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch {
    throw new Error("Prisma Client manifest is missing or invalid; run npm run db:generate");
  }

  const prismaVersion = JSON.parse(
    await readFile(path.join(root, "node_modules/prisma/package.json"), "utf8"),
  ).version;
  const currentInputHash = await hashFiles(root, inputFiles);
  const currentOutputHash = await outputHash(root, outputDir);

  if (manifest.formatVersion !== 1) {
    throw new Error("Unsupported Prisma Client manifest format; regenerate the client");
  }
  if (manifest.prismaVersion !== prismaVersion) {
    throw new Error(
      `Prisma Client version mismatch: generated=${manifest.prismaVersion}, installed=${prismaVersion}`,
    );
  }
  if (manifest.inputHash !== currentInputHash) {
    throw new Error("Prisma Client inputs changed; run npm run db:generate");
  }
  if (manifest.outputHash !== currentOutputHash) {
    throw new Error("Generated Prisma Client files were changed or are incomplete; regenerate the client");
  }

  console.log(`Prisma Client matches inputs and Prisma ${prismaVersion}`);
}

export async function runCli(command = process.argv[2], root = process.cwd()) {
  if (command === "generate") {
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "generate"], {
      cwd: root,
      stdio: "inherit",
      env: process.env,
    });
    await writeManifest(root);
  } else if (command === "check") {
    await checkManifest(root);
  } else if (command === "manifest") {
    await writeManifest(root);
  } else {
    throw new Error("Usage: node scripts/prisma-client.mjs <generate|check|manifest>");
  }
}

const isMain = process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  await runCli();
}
