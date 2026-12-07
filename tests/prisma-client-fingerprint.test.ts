import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkManifest, writeManifest } from "../scripts/prisma-client.mjs";

const temporaryDirectories: string[] = [];

async function createFixture() {
  const root = await mkdtemp(path.join(tmpdir(), "prisma-client-fingerprint-"));
  temporaryDirectories.push(root);

  await Promise.all([
    mkdir(path.join(root, "scripts"), { recursive: true }),
    mkdir(path.join(root, "prisma"), { recursive: true }),
    mkdir(path.join(root, "src/generated/prisma"), { recursive: true }),
    mkdir(path.join(root, "node_modules/prisma"), { recursive: true }),
  ]);

  const checker = await readFile(
    path.join(process.cwd(), "scripts/prisma-client.mjs"),
    "utf8",
  );
  await Promise.all([
    writeFile(path.join(root, "scripts/prisma-client.mjs"), checker),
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

async function runChecker(root: string, command: "manifest" | "check") {
  if (command === "manifest") return writeManifest(root);
  return checkManifest(root);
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
    await runChecker(root, "manifest");
    await runChecker(root, "check");

    await writeFile(
      path.join(root, "src/generated/prisma/client.ts"),
      "export const generated = false;\n",
    );

    await expect(runChecker(root, "check")).rejects.toThrow(
      "Generated Prisma Client files were changed or are incomplete",
    );
  });

  it("يفشل عندما يختلف إصدار Prisma المثبت عن إصدار التوليد", async () => {
    const root = await createFixture();
    await runChecker(root, "manifest");

    await writeFile(
      path.join(root, "node_modules/prisma/package.json"),
      '{"version":"7.1.0-test"}\n',
    );

    await expect(runChecker(root, "check")).rejects.toThrow(
      "Prisma Client version mismatch: generated=7.0.0-test, installed=7.1.0-test",
    );
  });

  it("يفشل عندما لا يطابق Prisma Client ملف Schema الحالي", async () => {
    const root = await createFixture();
    await runChecker(root, "manifest");

    await writeFile(
      path.join(root, "prisma/schema.prisma"),
      'generator client { provider = "prisma-client" output = "../src/generated/prisma" }\nmodel User { id String @id }\n',
    );

    await expect(runChecker(root, "check")).rejects.toThrow(
      "Prisma Client inputs changed; run npm run db:generate",
    );
  });
});
