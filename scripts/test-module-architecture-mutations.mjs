import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Mutations are isolated in a temporary repository copy, never in the checkout.
const root = process.cwd();
const scratch = mkdtempSync(join(tmpdir(), 'zawada-architecture-'));
const moduleRoot = resolve(root, 'src/modules');
const mutationRoot = join(moduleRoot, '__architecture_mutation_test__');
const cases = [
  { name: 'direct Prisma import', files: { 'domain/value.ts': "import { PrismaClient } from '@prisma/client';\nexport type Value = PrismaClient;\n" }, expected: 'Domain boundary' },
  { name: 'dynamic Prisma import', files: { 'application/run.ts': "export async function run() { return import('@/lib/prisma'); }\n" }, expected: 'Application boundary' },
  { name: 'application to infrastructure', files: { 'application/run.ts': "import '../infrastructure/adapter';\n", 'infrastructure/adapter.ts': 'export const adapter = true;\n' }, expected: 'Application boundary' },
  { name: 'transitive Prisma import', files: { 'application/run.ts': "import './helper';\n", 'application/helper.ts': "import '@/lib/prisma';\n" }, expected: 'Application boundary' },
  { name: 'import cycle', files: { 'infrastructure/a.ts': "import './b';\n", 'infrastructure/b.ts': "import './a';\n" }, expected: 'Import cycle' },
  { name: 'nonliteral dynamic import', files: { 'application/run.ts': "export async function run(name: string) { return import(name); }\n" }, expected: 'Nonliteral dynamic import' },
];

try {
  // Fail if the temporary module name already exists; never remove user code.
  for (const scenario of cases) {
    mkdirSync(mutationRoot, { recursive: false });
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
  rmSync(scratch, { recursive: true, force: true });
}
