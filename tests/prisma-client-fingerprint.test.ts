import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../scripts/prisma-client.mjs";

const temporaryDirectories: string[] = [];

async function createFixture() {
  const root = await mkdtemp(path.join(tmpdir(), "prisma-client-fingerprint-"));
  temporaryDirectories.push(root);

  await Promise.all([
    mkdir(path.join(root, "prisma"), { recursive: true }),
    mkdir(path.join(root, "src/generated/prisma"), { recursive: true }),
    mkdir(path.join(root, "node_modules/prisma"), { recursive: true }),
  ]);

  await Promise.all([
    writeFile(
      path.join(root, "prisma/schema.prisma"),
      'generator client { provider = "prisma-client" output = "../src/generated/prisma" }\n',
    ),
    writeFile(path.join(root, "prisma.config.ts"), "export default {};\n"),
    writeFile(path.join(root, "package.json"), '{"type":"module"}\n'),
    writeFile(path.join(root, "package-lock.json"), '{"lockfileVersion":3}\n'),
    writeFile(path.join(root, "tsconfig.json"), '{}\n'),
    writeFile(
      path.join(root, "node_modules/prisma/package.json"),
      '{"version":"7.0.0-test"}\n',
    ),
    writeFile(
      path.join(root, "src/generated/prisma/client.ts"),
      "export const generated = true;\n",
    ),
  ]);

  return root;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { force: true, recursive: true }),
    ),
  );
});

describe("Prisma Client fingerprint", () => {
  it("يفشل عندما تتغير بصمة ملفات Prisma Client المولدة", async () => {
    const root = await createFixture();
    await runCli("manifest", root);
    await runCli("check", root);

    await writeFile(
      path.join(root, "src/generated/prisma/client.ts"),
      "export const generated = false;\n",
    );

    await expect(runCli("check", root)).rejects.toThrow(
      "Generated Prisma Client files were changed or are incomplete",
    );
  });

  it("يفشل عندما يختلف إصدار Prisma المثبت عن إصدار التوليد", async () => {
    const root = await createFixture();
    await runCli("manifest", root);

    await writeFile(
      path.join(root, "node_modules/prisma/package.json"),
      '{"version":"7.1.0-test"}\n',
    );

    await expect(runCli("check", root)).rejects.toThrow(
      "Prisma Client version mismatch: generated=7.0.0-test, installed=7.1.0-test",
    );
  });

  it("يفشل عندما لا يطابق Prisma Client ملف Schema الحالي", async () => {
    const root = await createFixture();
    await runCli("manifest", root);

    await writeFile(
      path.join(root, "prisma/schema.prisma"),
      'generator client { provider = "prisma-client" output = "../src/generated/prisma" }\nmodel User { id String @id }\n',
    );

    await expect(runCli("check", root)).rejects.toThrow(
      "Prisma Client inputs changed; run npm run db:generate",
    );
  });

  it("rejects a missing or malformed manifest", async () => {
    const root = await createFixture();
    const manifestPath = path.join(root, "src/generated/prisma/.client-manifest.json");
    const message = "Prisma Client manifest is missing or invalid";
    await expect(runCli("check", root)).rejects.toThrow(message);
    await writeFile(manifestPath, "{");
    await expect(runCli("check", root)).rejects.toThrow(message);
  });

  it("rejects an unsupported manifest format with otherwise matching hashes", async () => {
    const root = await createFixture();
    await runCli("manifest", root);
    const manifestPath = path.join(root, "src/generated/prisma/.client-manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    await writeFile(manifestPath, JSON.stringify({ ...manifest, formatVersion: 2 }));
    await expect(runCli("check", root)).rejects.toThrow("Unsupported Prisma Client manifest format");
  });

  it("detects a removed generated file in a nested directory", async () => {
    const root = await createFixture();
    const models = path.join(root, "src/generated/prisma/models");
    await mkdir(models);
    const model = path.join(models, "User.ts");
    await writeFile(model, "export type User = { id: string };\n");
    await runCli("manifest", root);
    await expect(runCli("check", root)).resolves.toBeUndefined();
    await rm(model);
    await expect(runCli("check", root)).rejects.toThrow(
      "Generated Prisma Client files were changed or are incomplete",
    );
  });

  it("rejects unknown CLI commands", async () => {
    const root = await createFixture();
    await expect(runCli("unknown", root)).rejects.toThrow(
      "Usage: node scripts/prisma-client.mjs <generate|check|manifest>",
    );
  });
});
