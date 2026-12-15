import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const repositoryRoot = process.cwd();
const temporaryDirectory = await mkdtemp(resolve(repositoryRoot, '.eslint-negative-'));
const fixture = resolve(temporaryDirectory, 'unused-import.ts');
const fixtureArgument = relative(repositoryRoot, fixture).split('\\').join('/');
const eslintBin = resolve(repositoryRoot, 'node_modules', 'eslint', 'bin', 'eslint.js');

function runEslint(args, options = {}) {
  const result = spawnSync(process.execPath, [eslintBin, ...args], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

try {
  await writeFile(fixture, "import { readFile } from 'node:fs/promises';\nexport const value = 1;\n");

  const negativeGate = runEslint(['--no-ignore', fixtureArgument]);
  const output = `${negativeGate.stdout ?? ''}\n${negativeGate.stderr ?? ''}`;
  if (negativeGate.status === 0 || !output.includes('@typescript-eslint/no-unused-vars')) {
    throw new Error(`Expected the unused-import fixture to fail with @typescript-eslint/no-unused-vars (exit ${negativeGate.status}).\n${output}`);
  }

  // Remove the intentional violation before checking the clean repository tree.
  await rm(temporaryDirectory, { recursive: true, force: true });

  const cleanGate = runEslint(['.', '--max-warnings=0'], { stdio: 'inherit' });
  if (cleanGate.status !== 0) {
    throw new Error(`Clean-tree ESLint failed with exit code ${cleanGate.status}.`);
  }
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
