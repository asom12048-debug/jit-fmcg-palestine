import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// The fixture is temporary, uniquely named, and removed after every scenario.
// Never run concurrently with another architecture scan in the same checkout.
const root = process.cwd();
const mutationRoot = resolve(root, 'src/modules/__architecture_mutation_test__');
if (existsSync(mutationRoot)) throw new Error('Mutation fixture path already exists; refusing to overwrite it');
const cases = [
  { name: 'direct Prisma import', files: { 'domain/value.ts': "import { PrismaClient } from '@prisma/client';\nexport type Value = PrismaClient;\n" }, expected: 'Domain boundary' },
  { name: 'dynamic Prisma import', files: { 'application/run.ts': "export async function run() { return import('@/lib/prisma'); }\n" }, expected: 'Application boundary' },
  { name: 'application to infrastructure', files: { 'application/run.ts': "import '../infrastructure/adapter';\n", 'infrastructure/adapter.ts': 'export const adapter = true;\n' }, expected: 'Application boundary' },
  { name: 'transitive Prisma import', files: { 'application/run.ts': "import './helper';\n", 'application/helper.ts': "import '@/lib/prisma';\n" }, expected: 'Application boundary' },
  { name: 'import cycle', files: { 'infrastructure/a.ts': "import './b';\n", 'infrastructure/b.ts': "import './a';\n" }, expected: 'Import cycle' },
  { name: 'nonliteral dynamic import', files: { 'application/run.ts': "export async function run(name: string) { return import(name); }\n" }, expected: 'Nonliteral dynamic import' },
];
try {
  for (const scenario of cases) {
    mkdirSync(mutationRoot);
    try {
      for (const [path, content] of Object.entries(scenario.files)) {
        const destination = join(mutationRoot, path);
        mkdirSync(resolve(destination, '..'), { recursive: true });
        writeFileSync(destination, content);
      }
      let output = '';
      let failed = false;
      try {
        output = execFileSync(process.execPath, ['scripts/check-module-architecture.mjs'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (error) {
        failed = true;
        output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`;
      }
      if (!failed || !output.includes(scenario.expected)) throw new Error(`${scenario.name}: expected rejection containing ${scenario.expected}; received ${output.slice(0, 1500)}`);
      console.log(`PASS: rejected ${scenario.name}`);
    } finally {
      rmSync(mutationRoot, { recursive: true, force: true });
    }
  }
} finally {
  if (existsSync(mutationRoot)) rmSync(mutationRoot, { recursive: true, force: true });
}
