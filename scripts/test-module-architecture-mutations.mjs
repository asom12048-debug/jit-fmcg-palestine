import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Run sequentially: fixtures live in the checkout and must never overwrite real modules.
const root = process.cwd();
const modules = resolve(root, 'src/modules');
const fixture = '__architecture_mutation_test__';
const peer = '__architecture_peer_test__';
const roots = [resolve(modules, fixture), resolve(modules, peer)];
if (roots.some(existsSync)) throw new Error('Architecture mutation fixture already exists; refusing to overwrite it');
const cases = [
  { name: 'direct Prisma import', files: { [`${fixture}/domain/value.ts`]: "import { PrismaClient } from '@prisma/client';\nexport type Value = PrismaClient;\n" }, expected: 'Domain boundary' },
  { name: 'dynamic Prisma import', files: { [`${fixture}/application/run.ts`]: "export async function run() { return import('@/lib/prisma'); }\n" }, expected: 'Application boundary' },
  { name: 'application to infrastructure', files: { [`${fixture}/application/run.ts`]: "import '../infrastructure/adapter';\n", [`${fixture}/infrastructure/adapter.ts`]: 'export const adapter = true;\n' }, expected: 'Application boundary' },
  { name: 'transitive Prisma import', files: { [`${fixture}/application/run.ts`]: "import './helper';\n", [`${fixture}/application/helper.ts`]: "import '@/lib/prisma';\n" }, expected: 'Application boundary' },
  { name: 'import cycle', files: { [`${fixture}/infrastructure/a.ts`]: "import './b';\n", [`${fixture}/infrastructure/b.ts`]: "import './a';\n" }, expected: 'Import cycle' },
  { name: 'nonliteral dynamic import', files: { [`${fixture}/application/run.ts`]: "export async function run(name: string) { return import(name); }\n" }, expected: 'Nonliteral dynamic import' },
  { name: 'cross-domain private import', files: { [`${fixture}/infrastructure/run.ts`]: `import '../../${peer}/infrastructure/secret';\n`, [`${peer}/infrastructure/secret.ts`]: 'export const secret = 1;\n' }, expected: 'Cross-module private import' },
  { name: 'cross-domain dynamic private import', files: { [`${fixture}/infrastructure/run.ts`]: `export const load = () => import('../../${peer}/domain/private');\n`, [`${peer}/domain/private.ts`]: 'export const value = 1;\n' }, expected: 'Cross-module private import' },
  { name: 'cross-domain private re-export', files: { [`${fixture}/infrastructure/run.ts`]: `export { secret } from '../../${peer}/infrastructure/secret';\n`, [`${peer}/infrastructure/secret.ts`]: 'export const secret = 1;\n' }, expected: 'Cross-module private import' },
  { name: 'cross-domain import cycle', files: { [`${fixture}/index.ts`]: `import '../${peer}/index';\n`, [`${peer}/index.ts`]: `import '../${fixture}/index';\n` }, expected: 'Import cycle' },
  { name: 'public domain contract is allowed', files: { [`${fixture}/application/run.ts`]: `import type { PublicContract } from '../../${peer}/contracts/public';\nexport type Use = PublicContract;\n`, [`${peer}/contracts/public.ts`]: 'export interface PublicContract { id: string }\n' }, allowed: true },
  { name: 'new domain is discovered', files: { [`${peer}/domain/value.ts`]: "import { PrismaClient } from '@prisma/client';\nexport type Value = PrismaClient;\n" }, expected: 'Domain boundary' },
];

function clean() {
  for (const path of roots) rmSync(path, { recursive: true, force: true });
}
try {
  for (const scenario of cases) {
    if (roots.some(existsSync)) throw new Error('Fixture left behind by prior scenario');
    try {
      for (const [path, content] of Object.entries(scenario.files)) {
        const destination = resolve(modules, path);
        if (!roots.some(dir => destination.startsWith(dir + '/'))) throw new Error(`Unsafe fixture path: ${path}`);
        mkdirSync(resolve(destination, '..'), { recursive: true });
        writeFileSync(destination, content, { flag: 'wx' });
      }
      let output = '';
      let failed = false;
      try {
        output = execFileSync(process.execPath, ['scripts/check-module-architecture.mjs'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      } catch (error) {
        failed = true;
        output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`;
      }
      if (scenario.allowed ? failed : !failed || !output.includes(scenario.expected)) {
        throw new Error(`${scenario.name}: unexpected gate result: ${output.slice(0, 1500)}`);
      }
      console.log(`PASS: ${scenario.name}`);
    } finally {
      clean();
    }
  }
} finally {
  clean();
}
