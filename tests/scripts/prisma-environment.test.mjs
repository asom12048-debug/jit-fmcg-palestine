import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const checker = "scripts/check-prisma-environment.mjs";

function runChecker(extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [checker], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PRISMA_MIRROR_CHECK_TIMEOUT_MS: "2000",
        ...extraEnv,
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code, signal) => resolve({ code, signal, stdout, stderr }));
  });
}

function withoutMirror() {
  const env = { ...process.env };
  delete env.PRISMA_ENGINES_MIRROR;
  return env;
}

function startMirror(statusCode = 200) {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push({ method: request.method, url: request.url });
    response.writeHead(statusCode, { "content-type": "application/octet-stream" });
    response.end();
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        server,
        requests,
        mirror: `http://127.0.0.1:${address.port}`,
      });
    });
  });
}

test("يفشل مبكرًا عندما لا يكون عنوان المرآة معرّفًا", async () => {
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [checker], {
      cwd: process.cwd(),
      env: { ...withoutMirror(), PRISMA_MIRROR_CHECK_TIMEOUT_MS: "2000" },
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stderr }));
  });
  assert.equal(result.code, 2);
  assert.match(result.stderr, /PRISMA_ENGINES_MIRROR is not set/);
});

test("يرفض اسم النطاق التجريبي دون محاولة اتصال", async () => {
  const result = await runChecker({
    PRISMA_ENGINES_MIRROR: "https://prisma-engines.internal.example",
  });
  assert.equal(result.code, 2);
  assert.match(result.stderr, /still contains an example hostname/);
});

test("يفشل برسالة واضحة عندما ترفض المرآة ملف المحرك", async (t) => {
  const fixture = await startMirror(403);
  t.after(() => fixture.server.close());
  const result = await runChecker({ PRISMA_ENGINES_MIRROR: fixture.mirror });
  assert.equal(result.code, 2);
  assert.match(result.stderr, /mirror probe returned HTTP 403/);
  assert.equal(fixture.requests[0]?.method, "HEAD");
  assert.match(fixture.requests[0]?.url ?? "", /^\/all_commits\/[a-f0-9]+\//);
  assert.match(fixture.requests[0]?.url ?? "", /\/schema-engine\.gz$/);
});

test("ينجح عندما تكون الحزم والملفات وقطعة المحرك متاحة", async (t) => {
  const fixture = await startMirror(200);
  t.after(() => fixture.server.close());
  const result = await runChecker({ PRISMA_ENGINES_MIRROR: `${fixture.mirror}/` });
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /Prisma environment check passed/);
  assert.match(result.stdout, /Engine artifact available/);
  assert.match(result.stdout, /Prisma Client output: src\/generated\/prisma/);
  assert.match(result.stdout, /Prisma Client module: @\/generated\/prisma\/client/);
  assert.equal(fixture.requests[0]?.method, "HEAD");
});

test("الوضع التجريبي يخطط دون مرآة ولا ينفذ اتصالًا", async () => {
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/generate-prisma-with-mirror.mjs", "--dry-run"], {
      cwd: process.cwd(),
      env: withoutMirror(),
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /dry run passed/i);
  assert.match(result.stdout, /prisma generate was not executed/i);
  assert.match(result.stdout, /Prisma Client output: src\/generated\/prisma/);
  assert.match(result.stdout, /Prisma Client module: @\/generated\/prisma\/client/);
  assert.match(result.stderr, /PRISMA_ENGINES_MIRROR is not set/);
});


test("مسار استيراد seed يطابق مخرج Prisma Client", async () => {
  const seedPath = path.resolve("prisma/seed.ts");
  const schemaPath = path.resolve("prisma/schema.prisma");
  const [seed, schema] = await Promise.all([
    readFile(seedPath, "utf8"),
    readFile(schemaPath, "utf8"),
  ]);

  const importMatch = seed.match(
    /from\s+["']([^"']*generated\/prisma\/client)["']/,
  );
  assert.ok(importMatch, "يجب أن يستورد seed ملف Prisma Client المولّد");
  assert.equal(importMatch[1], "../src/generated/prisma/client");

  const generatorMatch = schema.match(/generator\s+client\s*\{([\s\S]*?)\}/m);
  const outputMatch = generatorMatch?.[1].match(/output\s*=\s*"([^"]+)"/);
  assert.ok(outputMatch, "يجب تعريف generator client.output في schema");

  const generatedClient = path.resolve(
    path.dirname(schemaPath),
    outputMatch[1],
    "client",
  );
  const importedClient = path.resolve(path.dirname(seedPath), importMatch[1]);
  assert.equal(importedClient, generatedClient);
});

test("يمرر رمز الخروج عندما يفشل توليد Prisma Client", async (t) => {
  const fixture = await startMirror(200);
  t.after(() => fixture.server.close());

  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/generate-prisma-with-mirror.mjs"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "test",
        PRISMA_ENGINES_MIRROR: fixture.mirror,
        PRISMA_MIRROR_CHECK_TIMEOUT_MS: "2000",
        PRISMA_GENERATE_TEST_SCRIPT: "tests/scripts/prisma-generate-failure-fixture.mjs",
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });

  assert.equal(result.code, 17);
  assert.match(result.stdout, /Prisma environment check passed/);
  assert.match(result.stderr, /Simulated Prisma generation failure/);
  assert.match(result.stderr, /generation failed with exit code 17/);
  assert.equal(fixture.requests[0]?.method, "HEAD");
});

test("يمنع فحص TypeScript عندما يكون Prisma Client مفقودًا", async () => {
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/typecheck-with-prisma-client.mjs"], {
      cwd: process.cwd(),
      env: process.env,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });

  assert.equal(result.code, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /TypeScript check blocked/);
  assert.match(result.stderr, /src\/generated\/prisma\/client\.ts/);
  assert.match(result.stderr, /npm run db:generate/);
});
