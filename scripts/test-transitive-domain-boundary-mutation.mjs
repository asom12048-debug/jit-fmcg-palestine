import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';

// Negative regression test: a shared helper must not conceal a private cross-domain dependency.
// This deliberately fails until check-module-architecture.mjs enforces the transitive boundary.
const root = process.cwd();
const source = resolve(root, 'src');
const a = resolve(source, 'modules/__boundary_probe_a__');
const b = resolve(source, 'modules/__boundary_probe_b__');
const helper = resolve(source, '__boundary_probe_shared__.ts');
const fixtures = [a, b, helper];
if (fixtures.some(existsSync)) throw new Error('Boundary probe fixture exists; refusing to overwrite it');
const within = (path, dir) => path.startsWith(dir + sep);
function put(path, text) {
  if (!within(path, a) && !within(path, b) && path !== helper) throw new Error('Unsafe mutation path');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text, { flag: 'wx' });
}
try {
  put(resolve(a, 'application/run.ts'), "import '../../../__boundary_probe_shared__';\nexport const run = true;\n");
  put(helper, "import './modules/__boundary_probe_b__/infrastructure/private';\n");
  put(resolve(b, 'infrastructure/private.ts'), 'export const privateAdapter = true;\n');
  let failed = false;
  let output = '';
  try {
    output = execFileSync(process.execPath, ['scripts/check-module-architecture.mjs'], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000,
    });
  } catch (error) {
    failed = true;
    output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`;
  }
  if (!failed || !output.includes('Transitive cross-module private import')) {
    throw new Error(`Architecture gate failed to reject a transitive private cross-domain import. Gate failed: ${failed}. Output: ${output.slice(0, 1200)}`);
  }
  console.log('PASS: transitive cross-domain private import rejected');
} finally {
  for (const path of fixtures) rmSync(path, { recursive: true, force: true });
}
