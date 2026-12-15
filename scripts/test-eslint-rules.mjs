import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const temporaryDirectory = await mkdtemp(join(process.cwd(), '.eslint-negative-'));
const fixture = join(temporaryDirectory, 'unused-import.ts');

try {
  await writeFile(fixture, "import { readFile } from 'node:fs/promises';\nexport const value = 1;\n");

  const negativeGate = spawnSync(
    process.execPath,
    ['./node_modules/eslint/bin/eslint.js', '--no-ignore', fixture],
    { cwd: process.cwd(), encoding: 'utf8' },
  );

  const output = `${negativeGate.stdout}\n${negativeGate.stderr}`;
  if (negativeGate.status === 0 || !output.includes('@typescript-eslint/no-unused-vars')) {
    throw new Error(`Expected the unused-import fixture to fail with @typescript-eslint/no-unused-vars.\n${output}`);
  }

  // Remove the intentional violation before checking the clean repository tree.
  await rm(temporaryDirectory, { recursive: true, force: true });

  const cleanGate = spawnSync(
    process.execPath,
    ['./node_modules/eslint/bin/eslint.js', '.', '--max-warnings=0'],
    { cwd: process.cwd(), encoding: 'utf8', stdio: 'inherit' },
  );

  if (cleanGate.status !== 0) {
    throw new Error(`Clean-tree ESLint failed with exit code ${cleanGate.status}.`);
  }
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
